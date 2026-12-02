"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { hasPosPermission } from "@/features/pos/server/engine";
import { enableRecommendedBusinessBehaviorsForTemplate } from "@/features/business-behaviors/server";
import { getBusinessTemplate } from "@/features/business-templates/business-template-registry";
import {
  buildTemplatePosLayoutSchema,
  flattenTemplateCategories,
} from "@/features/pos/templates/business-templates";
import {
  normalizeTemplateName,
  templateCategoryMatchesExisting,
} from "@/features/pos/templates/matching";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";
import { appRoutePaths } from "@/lib/routes";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const applyPosBusinessTemplateSchema = z.object({
  tenantId: z.string().uuid(),
  branchId: z.string().uuid().nullable().optional(),
  templateKey: z.string().min(1),
  locale: z.enum(["en", "de", "fr"]).default("en"),
  options: z.object({
    createCategories: z.boolean().default(true),
    createProductGroups: z.boolean().default(true),
    createPosLayout: z.boolean().default(true),
    createRestaurantTables: z.boolean().default(false),
  }),
});

export type ApplyPosBusinessTemplateInput = z.infer<
  typeof applyPosBusinessTemplateSchema
>;

export type PosTemplateApplySummary = {
  status: "success" | "error";
  templateKey: string;
  created: {
    categories: number;
    subcategories: number;
    productGroups: number;
    posLayouts: number;
    restaurantHalls: number;
    restaurantTables: number;
    businessBehaviors: number;
  };
  skipped: {
    categories: number;
    subcategories: number;
    productGroups: number;
    posLayouts: number;
    restaurantHalls: number;
    restaurantTables: number;
    businessBehaviors: number;
  };
  errors: string[];
  layoutId?: string;
};

type CategoryRow = {
  id: string;
  code: string;
  parent_id: string | null;
  level: "category" | "subcategory";
  name_translations: Record<string, string | undefined>;
};

type ProductGroupRow = {
  id: string;
  code: string;
  name: string;
};

function emptySummary(templateKey: string): PosTemplateApplySummary {
  return {
    status: "success",
    templateKey,
    created: {
      categories: 0,
      subcategories: 0,
      productGroups: 0,
      posLayouts: 0,
      restaurantHalls: 0,
      restaurantTables: 0,
      businessBehaviors: 0,
    },
    skipped: {
      categories: 0,
      subcategories: 0,
      productGroups: 0,
      posLayouts: 0,
      restaurantHalls: 0,
      restaurantTables: 0,
      businessBehaviors: 0,
    },
    errors: [],
  };
}

async function requireTemplateActor(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error(userError?.message ?? "Missing authenticated user");
  }

  const { data: membership, error: membershipError } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("is_active", true)
    .eq("tenant_id", tenantId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError) throw membershipError;
  if (!membership) {
    throw new Error("Current user is not a member of the selected tenant.");
  }

  if (!hasPosPermission(membership.role as string, "manage_pos_layout")) {
    throw new Error("Forbidden");
  }

  return { user, role: membership.role as string };
}

export async function applyPosBusinessTemplate(
  input: ApplyPosBusinessTemplateInput,
): Promise<PosTemplateApplySummary> {
  const parsed = applyPosBusinessTemplateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ...emptySummary(input.templateKey ?? "unknown"),
      status: "error",
      errors: ["Validation failed."],
    };
  }

  const { tenantId, branchId, templateKey, options, locale } = parsed.data;
  const summary = emptySummary(templateKey);
  const template = getBusinessTemplate(templateKey);

  if (!template) {
    return {
      ...summary,
      status: "error",
      errors: [`Unknown POS business template: ${templateKey}`],
    };
  }

  try {
    const actor = await requireTemplateActor(tenantId);
    const admin = createSupabaseAdminClient();

    const { data: categoryRows, error: categoryFetchError } = await admin
      .from("catalog_categories")
      .select("id, code, parent_id, level, name_translations")
      .eq("tenant_id", tenantId);
    if (categoryFetchError) throw categoryFetchError;

    const categories = ((categoryRows ?? []) as CategoryRow[]).slice();
    const categoryIdsByCode = new Map(
      categories.map((category) => [category.code, category.id]),
    );

    if (options.createCategories) {
      for (const templateCategory of template.categories) {
        let existing = categories.find(
          (category) => templateCategoryMatchesExisting(category, templateCategory),
        );

        if (!existing) {
          const { data: inserted, error: insertError } = await admin
            .from("catalog_categories")
            .insert({
              tenant_id: tenantId,
              code: templateCategory.code,
              parent_id: null,
              level: "category",
              is_active: true,
              name_translations: templateCategory.label,
            })
            .select("id, code, parent_id, level, name_translations")
            .single();
          if (insertError || !inserted) throw insertError;
          existing = inserted as CategoryRow;
          categories.push(existing);
          summary.created.categories += 1;
        } else {
          summary.skipped.categories += 1;
        }

        categoryIdsByCode.set(templateCategory.code, existing.id);

        for (const subcategory of templateCategory.subcategories ?? []) {
          let existingSubcategory = categories.find(
            (category) =>
              category.parent_id === existing.id &&
              templateCategoryMatchesExisting(category, subcategory),
          );

          if (!existingSubcategory) {
            const { data: inserted, error: insertError } = await admin
              .from("catalog_categories")
              .insert({
                tenant_id: tenantId,
                code: subcategory.code,
                parent_id: existing.id,
                level: "subcategory",
                is_active: true,
                name_translations: subcategory.label,
              })
              .select("id, code, parent_id, level, name_translations")
              .single();
            if (insertError || !inserted) throw insertError;
            existingSubcategory = inserted as CategoryRow;
            categories.push(existingSubcategory);
            summary.created.subcategories += 1;
          } else {
            summary.skipped.subcategories += 1;
          }
          categoryIdsByCode.set(subcategory.code, existingSubcategory.id);
        }
      }
    } else {
      for (const category of categories) {
        const matchingTemplateCategory = flattenTemplateCategories(
          template.categories,
        ).find((entry) => entry.code === category.code);
        if (matchingTemplateCategory) {
          categoryIdsByCode.set(matchingTemplateCategory.code, category.id);
        }
      }
    }

    if (options.createProductGroups) {
      const { data: groupRows, error: groupFetchError } = await admin
        .from("product_groups")
        .select("id, code, name")
        .eq("tenant_id", tenantId);
      if (groupFetchError) throw groupFetchError;
      const groups = ((groupRows ?? []) as ProductGroupRow[]).slice();

      for (const productGroup of template.productGroups) {
        const exists = groups.some(
          (group) =>
            group.code === productGroup.code ||
            normalizeTemplateName(group.name) ===
              normalizeTemplateName(productGroup.name),
        );
        if (exists) {
          summary.skipped.productGroups += 1;
          continue;
        }

        const { data: inserted, error: insertError } = await admin
          .from("product_groups")
          .insert({
            tenant_id: tenantId,
            code: productGroup.code,
            name: productGroup.name,
            group_type: "manual",
            is_active: true,
          })
          .select("id, code, name")
          .single();
        if (insertError || !inserted) throw insertError;
        groups.push(inserted as ProductGroupRow);
        summary.created.productGroups += 1;
      }
    }

    if (options.createPosLayout) {
      const missingCategoryCodes = flattenTemplateCategories(
        template.categories,
      )
        .map((category) => category.code)
        .filter((code) => !categoryIdsByCode.has(code));

      if (missingCategoryCodes.length) {
        summary.errors.push(
          `POS layout skipped because categories are missing: ${missingCategoryCodes.join(", ")}`,
        );
      } else {
        const { data: existingLayout, error: layoutFetchError } = await admin
          .from("pos_dashboard_layouts")
          .select("id")
          .eq("tenant_id", tenantId)
          .eq("name", template.posLayout.name)
          .eq("is_active", true)
          .maybeSingle();
        if (layoutFetchError) throw layoutFetchError;

        if (existingLayout?.id) {
          summary.skipped.posLayouts += 1;
          summary.layoutId = existingLayout.id;
        } else {
          if (branchId) {
            await admin
              .from("pos_dashboard_layouts")
              .update({ is_default: false })
              .eq("tenant_id", tenantId)
              .is("terminal_id", null)
              .eq("branch_id", branchId);
          } else {
            await admin
              .from("pos_dashboard_layouts")
              .update({ is_default: false })
              .eq("tenant_id", tenantId)
              .is("terminal_id", null)
              .is("branch_id", null);
          }

          const now = new Date().toISOString();
          const layoutSchema = {
            ...buildTemplatePosLayoutSchema({
              template,
              categoryIdsByCode,
            }),
            publishedVersion: 1,
          };
          const { data: layout, error: layoutError } = await admin
            .from("pos_dashboard_layouts")
            .insert({
              tenant_id: tenantId,
              branch_id: branchId ?? null,
              terminal_id: null,
              name: template.posLayout.name,
              is_default: true,
              layout_schema: layoutSchema,
              status: "published",
              version: 1,
              published_version: 1,
              scope_type: branchId ? "branch" : "tenant",
              published_at: now,
              published_by: actor.user.id,
              is_active: true,
              created_by: actor.user.id,
            })
            .select("id")
            .single();
          if (layoutError || !layout) throw layoutError;
          summary.created.posLayouts += 1;
          summary.layoutId = layout.id;

          const { error: versionError } = await admin
            .from("pos_dashboard_layout_versions")
            .insert({
              tenant_id: tenantId,
              layout_id: layout.id,
              version: 1,
              layout_schema: layoutSchema,
              created_by: actor.user.id,
            });
          if (versionError) throw versionError;
        }
      }
    }

    if (options.createRestaurantTables && template.restaurantHalls?.length) {
      const { data: existingHalls, error: hallFetchError } = await admin
        .from("restaurant_halls")
        .select("id, code")
        .eq("tenant_id", tenantId);
      if (hallFetchError) throw hallFetchError;

      const hallIdsByCode = new Map(
        (existingHalls ?? []).map((hall) => [hall.code as string, hall.id as string]),
      );

      for (const hall of template.restaurantHalls) {
        let hallId = hallIdsByCode.get(hall.code);
        if (!hallId) {
          const { data: insertedHall, error: hallError } = await admin
            .from("restaurant_halls")
            .insert({
              tenant_id: tenantId,
              branch_id: branchId ?? null,
              name: hall.name,
              code: hall.code,
              sort_order: hall.sortOrder,
              is_active: true,
            })
            .select("id")
            .single();
          if (hallError || !insertedHall) throw hallError;
          hallId = insertedHall.id as string;
          hallIdsByCode.set(hall.code, hallId);
          summary.created.restaurantHalls += 1;
        } else {
          summary.skipped.restaurantHalls += 1;
        }

        const { data: existingTables, error: tableFetchError } = await admin
          .from("restaurant_tables")
          .select("table_number")
          .eq("tenant_id", tenantId)
          .eq("hall_id", hallId);
        if (tableFetchError) throw tableFetchError;
        const existingTableNumbers = new Set(
          (existingTables ?? []).map((table) => table.table_number as string),
        );
        const tablesToInsert = hall.tables.filter(
          (table) => !existingTableNumbers.has(table.tableNumber),
        );

        if (tablesToInsert.length) {
          const { error: tableInsertError } = await admin
            .from("restaurant_tables")
            .insert(
              tablesToInsert.map((table) => ({
                tenant_id: tenantId,
                hall_id: hallId,
                table_number: table.tableNumber,
                display_name: table.displayName,
                seats: table.seats,
                x_position: table.xPosition,
                y_position: table.yPosition,
                shape: table.shape ?? "rectangle",
                is_active: true,
              })),
            );
          if (tableInsertError) throw tableInsertError;
          summary.created.restaurantTables += tablesToInsert.length;
        }
        summary.skipped.restaurantTables +=
          hall.tables.length - tablesToInsert.length;
      }
    }

    const behaviorSummary = await enableRecommendedBusinessBehaviorsForTemplate({
      tenantId,
      templateKey,
      client: admin,
    });
    summary.created.businessBehaviors = behaviorSummary.created;
    summary.skipped.businessBehaviors = behaviorSummary.skipped;

    await admin.from("activity_log").insert({
      tenant_id: tenantId,
      entity_type: "pos_business_template",
      entity_id: summary.layoutId ?? null,
      action_type: "pos_business_template_applied",
      actor_id: actor.user.id,
      metadata: {
        templateKey,
        options,
        summary,
      },
    });

    revalidatePath(buildLocalePath(locale as Locale, appRoutePaths.categories));
    revalidatePath(buildLocalePath(locale as Locale, appRoutePaths.posLayouts));
    revalidatePath(buildLocalePath(locale as Locale, appRoutePaths.pos));
  } catch (error) {
    summary.status = "error";
    summary.errors.push(
      error instanceof Error ? error.message : "Template application failed.",
    );
  }

  if (summary.errors.length) {
    summary.status = "error";
  }

  return summary;
}
