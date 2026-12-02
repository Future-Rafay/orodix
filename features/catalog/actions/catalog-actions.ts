"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { PostgrestError } from "@supabase/supabase-js";

import type { ActionDebugInfo, ActionResult } from "@/features/_shared/types/action-result";
import { logActionError, logActionStart, logActionSuccess, logSupabaseError } from "@/features/_shared/server/action-logger";
import {
  categorySchema,
  itemSchema,
  taxProfileSchema,
  type CategoryFormValues,
  type ItemFormValues,
  type TaxProfileFormValues,
} from "@/features/catalog/schemas";
import { buildCatalogItemMutationPayload } from "@/features/catalog/item-mapping";
import { buildLocalePath } from "@/lib/auth/paths";
import { appRoutePaths } from "@/lib/routes";
import type { Locale } from "@/lib/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type MutationSuccess = {
  id: string;
};
type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type MutationContext =
  | { result: ActionResult<never> }
  | { supabase: SupabaseServerClient; user: { id: string }; debug: ActionDebugInfo };

function makeDebug(params: Partial<ActionDebugInfo> & { action: string }): ActionDebugInfo {
  return {
    action: params.action,
    tenantId: params.tenantId,
    userId: params.userId,
    inputSummary: params.inputSummary,
    dbOperation: params.dbOperation,
    table: params.table,
    rowCount: params.rowCount,
    insertedId: params.insertedId,
    timestamp: new Date().toISOString(),
  };
}

function supabaseFailure(debug: ActionDebugInfo, error: PostgrestError, fallback = "Database operation failed."): ActionResult<never> {
  logSupabaseError({ ...debug, supabaseError: error });
  return {
    ok: false,
    error: error.message || fallback,
    code: error.code,
    details: {
      details: error.details,
      hint: error.hint,
    },
    debug,
  };
}

async function getMutationContext(action: string, tenantId: string, inputSummary: Record<string, unknown>): Promise<MutationContext> {
  const debug = makeDebug({ action, tenantId, inputSummary });

  if (!tenantId) {
    const result = { ok: false, error: "Missing tenantId", code: "missing-tenant", debug } satisfies ActionResult<never>;
    logActionError({ ...debug, error: result.error });
    return { result };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    const result = { ok: false, error: userError.message, code: "auth-user-error", debug } satisfies ActionResult<never>;
    logActionError({ ...debug, error: userError.message });
    return { result };
  }

  if (!user) {
    const result = { ok: false, error: "Missing authenticated user", code: "missing-user", debug } satisfies ActionResult<never>;
    logActionError({ ...debug, error: result.error });
    return { result };
  }

  const contextDebug = { ...debug, userId: user.id };
  logActionStart(contextDebug);

  const { data: membership, error: membershipError } = await supabase
    .from("tenant_memberships")
    .select("tenant_id, role")
    .eq("is_active", true)
    .eq("tenant_id", tenantId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError) {
    return { result: supabaseFailure({ ...contextDebug, dbOperation: "select", table: "tenant_memberships" }, membershipError) };
  }

  if (!membership) {
    const result = {
      ok: false,
      error: "Current user is not a member of the selected tenant.",
      code: "tenant-membership-missing",
      debug: { ...contextDebug, dbOperation: "select", table: "tenant_memberships", rowCount: 0 },
    } satisfies ActionResult<never>;
    logActionError({ ...result.debug, error: result.error });
    return { result };
  }

  return { supabase, user, debug: contextDebug };
}

async function verifyVisibleById(params: {
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  action: string;
  tenantId: string;
  userId: string;
  table: string;
  id: string;
  select: string;
}) {
  const debug = makeDebug({
    action: params.action,
    tenantId: params.tenantId,
    userId: params.userId,
    dbOperation: "verify-select",
    table: params.table,
    insertedId: params.id,
  });
  const { data, error } = await params.supabase
    .from(params.table)
    .select(params.select)
    .eq("id", params.id)
    .eq("tenant_id", params.tenantId)
    .single();

  if (error) {
    logSupabaseError({ ...debug, supabaseError: error });
    return {
      ok: false,
      error: "Record was inserted but could not be read back. Check RLS/select policies or tenant_id.",
      code: error.code,
      details: { details: error.details, hint: error.hint },
      debug,
    } satisfies ActionResult<never>;
  }

  if (!data) {
    return {
      ok: false,
      error: "Record was inserted but could not be read back. Check RLS/select policies or tenant_id.",
      code: "read-after-write-missing",
      debug: { ...debug, rowCount: 0 },
    } satisfies ActionResult<never>;
  }

  logActionSuccess({ ...debug, rowCount: 1 });
  return { ok: true, data, debug: { ...debug, rowCount: 1 } } satisfies ActionResult<unknown>;
}

export async function saveCategoryAction(params: {
  locale: Locale;
  tenantId: string;
  categoryId?: string;
  values: CategoryFormValues;
}): Promise<ActionResult<MutationSuccess> | void> {
  const action = "saveCategoryAction";
  const parsed = categorySchema.safeParse(params.values);

  if (!parsed.success) {
    const debug = makeDebug({ action, tenantId: params.tenantId, inputSummary: { categoryId: params.categoryId, code: params.values.code } });
    logActionError({ ...debug, error: "validation" });
    return { ok: false, error: "Validation failed", code: "validation", details: parsed.error.flatten(), debug };
  }

  const context = await getMutationContext(action, params.tenantId, {
    categoryId: params.categoryId,
    code: parsed.data.code,
    level: parsed.data.level,
    parentId: parsed.data.parentId,
    isActive: parsed.data.isActive,
    locales: Object.keys(parsed.data.nameTranslations),
  });
  if ("result" in context) {
    return context.result;
  }

  const { supabase, user, debug } = context;
  const payload = {
    tenant_id: params.tenantId,
    code: parsed.data.code,
    parent_id: parsed.data.parentId,
    level: parsed.data.level,
    is_active: parsed.data.isActive,
    name_translations: parsed.data.nameTranslations,
  };

  const operation = params.categoryId ? "update" : "insert";
  const mutationDebug = { ...debug, dbOperation: operation, table: "catalog_categories" };
  const query = params.categoryId
    ? supabase
        .from("catalog_categories")
        .update(payload)
        .eq("tenant_id", params.tenantId)
        .eq("id", params.categoryId)
    : supabase.from("catalog_categories").insert(payload);

  const { data, error } = await query.select("id, tenant_id, code").single();

  if (error) {
    return supabaseFailure(mutationDebug, error);
  }

  if (!data?.id) {
    const result = {
      ok: false,
      error: "Insert completed but no row was returned.",
      code: "missing-returned-row",
      debug: { ...mutationDebug, rowCount: 0 },
    } satisfies ActionResult<never>;
    logActionError({ ...result.debug, error: result.error });
    return result;
  }

  const verify = await verifyVisibleById({
    supabase,
    action,
    tenantId: params.tenantId,
    userId: user.id,
    table: "catalog_categories",
    id: data.id,
    select: "id, tenant_id, code",
  });
  if (!verify.ok) {
    return verify;
  }

  logActionSuccess({ ...mutationDebug, insertedId: data.id, rowCount: 1 });
  revalidatePath(buildLocalePath(params.locale, appRoutePaths.categories));
  redirect(buildLocalePath(params.locale, appRoutePaths.categories));
}

export async function saveItemAction(params: {
  locale: Locale;
  tenantId: string;
  itemId?: string;
  values: ItemFormValues;
}): Promise<ActionResult<MutationSuccess> | void> {
  const action = "saveItemAction";
  const parsed = itemSchema.safeParse(params.values);

  if (!parsed.success) {
    const debug = makeDebug({ action, tenantId: params.tenantId, inputSummary: { itemId: params.itemId, sku: params.values.sku } });
    logActionError({ ...debug, error: "validation" });
    return { ok: false, error: "Validation failed", code: "validation", details: parsed.error.flatten(), debug };
  }

  const context = await getMutationContext(action, params.tenantId, {
    itemId: params.itemId,
    sku: parsed.data.sku,
    itemType: parsed.data.itemType,
    categoryId: parsed.data.categoryId,
    subcategoryId: parsed.data.subcategoryId,
    taxProfileId: parsed.data.taxProfileId,
  });
  if ("result" in context) {
    return context.result;
  }

  const { supabase, user, debug } = context;
  const payload = buildCatalogItemMutationPayload(params.tenantId, parsed.data);

  const referenceChecks = [
    { table: "catalog_categories", id: parsed.data.categoryId, label: "categoryId" },
    ...(parsed.data.subcategoryId ? [{ table: "catalog_categories", id: parsed.data.subcategoryId, label: "subcategoryId" }] : []),
    { table: "tax_profiles", id: parsed.data.taxProfileId, label: "taxProfileId" },
  ];

  for (const reference of referenceChecks) {
    const { data: referenceRow, error: referenceError } = await supabase
      .from(reference.table)
      .select("id, tenant_id")
      .eq("tenant_id", params.tenantId)
      .eq("id", reference.id)
      .maybeSingle();

    if (referenceError) {
      return supabaseFailure({ ...debug, dbOperation: "reference-check", table: reference.table }, referenceError);
    }

    if (!referenceRow) {
      const result = {
        ok: false,
        error: `Invalid ${reference.label}: record does not belong to the current tenant or is not visible.`,
        code: "invalid-reference",
        debug: { ...debug, dbOperation: "reference-check", table: reference.table, rowCount: 0 },
      } satisfies ActionResult<never>;
      logActionError({ ...result.debug, error: result.error });
      return result;
    }
  }

  const operation = params.itemId ? "update" : "insert";
  const mutationDebug = { ...debug, dbOperation: operation, table: "catalog_items" };
  const query = params.itemId
    ? supabase
        .from("catalog_items")
        .update(payload)
        .eq("tenant_id", params.tenantId)
        .eq("id", params.itemId)
    : supabase.from("catalog_items").insert(payload);

  const { data, error } = params.itemId
    ? await query.select("id, tenant_id, sku").single()
    : await query.select("id, tenant_id, sku").single();

  if (error) {
    return supabaseFailure(mutationDebug, error);
  }

  const itemId = params.itemId ?? data?.id;
  if (!itemId) {
    const result = {
      ok: false,
      error: "Insert completed but no row was returned.",
      code: "missing-returned-row",
      debug: { ...mutationDebug, rowCount: 0 },
    } satisfies ActionResult<never>;
    logActionError({ ...result.debug, error: result.error });
    return result;
  }

  const verify = await verifyVisibleById({
    supabase,
    action,
    tenantId: params.tenantId,
    userId: user.id,
    table: "catalog_items",
    id: itemId,
    select: "id, tenant_id, sku, is_active, allow_sales_invoice",
  });
  if (!verify.ok) {
    return verify;
  }

  logActionSuccess({ ...mutationDebug, insertedId: itemId, rowCount: 1 });
  revalidatePath(buildLocalePath(params.locale, appRoutePaths.items));
  revalidatePath(buildLocalePath(params.locale, appRoutePaths.newInvoice));
  if (params.itemId) {
    revalidatePath(buildLocalePath(params.locale, `/catalog/items/${itemId}`));
    redirect(buildLocalePath(params.locale, `/catalog/items/${itemId}`));
  }

  redirect(buildLocalePath(params.locale, appRoutePaths.items));
}

export async function toggleCategoryActiveAction(params: {
  locale: Locale;
  tenantId: string;
  categoryId: string;
  isActive: boolean;
}) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("catalog_categories")
    .update({ is_active: params.isActive })
    .eq("tenant_id", params.tenantId)
    .eq("id", params.categoryId)
    .select("id, tenant_id, is_active")
    .single();

  if (error) {
    return { ok: false, error: error.message, code: error.code } satisfies ActionResult;
  }

  if (!data?.id) {
    return { ok: false, error: "Category update completed but no row was returned.", code: "missing-returned-row" } satisfies ActionResult;
  }

  revalidatePath(buildLocalePath(params.locale, appRoutePaths.categories));
  revalidatePath(buildLocalePath(params.locale, appRoutePaths.items));
  revalidatePath(buildLocalePath(params.locale, appRoutePaths.newItem));
  return { ok: true, data: { id: data.id } } satisfies ActionResult<MutationSuccess>;
}

export async function deleteCategoryAction(params: {
  locale: Locale;
  tenantId: string;
  categoryId: string;
}) {
  const supabase = await createSupabaseServerClient();
  const [
    { count: itemCount, error: itemCountError },
    { count: childCount, error: childCountError },
  ] = await Promise.all([
    supabase
      .from("catalog_items")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", params.tenantId)
      .or(`category_id.eq.${params.categoryId},subcategory_id.eq.${params.categoryId}`),
    supabase
      .from("catalog_categories")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", params.tenantId)
      .eq("parent_id", params.categoryId),
  ]);

  if (itemCountError) {
    return { ok: false, error: itemCountError.message, code: itemCountError.code } satisfies ActionResult;
  }

  if (childCountError) {
    return { ok: false, error: childCountError.message, code: childCountError.code } satisfies ActionResult;
  }

  if ((itemCount ?? 0) > 0 || (childCount ?? 0) > 0) {
    return {
      ok: false,
      error: "This category is used by items. Deactivate it instead.",
      code: "category-in-use",
      details: { itemCount, childCount },
    } satisfies ActionResult;
  }

  const { data, error } = await supabase
    .from("catalog_categories")
    .delete()
    .eq("tenant_id", params.tenantId)
    .eq("id", params.categoryId)
    .select("id")
    .single();

  if (error) {
    return { ok: false, error: error.message, code: error.code } satisfies ActionResult;
  }

  if (!data?.id) {
    return { ok: false, error: "Category delete completed but no row was returned.", code: "missing-returned-row" } satisfies ActionResult;
  }

  revalidatePath(buildLocalePath(params.locale, appRoutePaths.categories));
  revalidatePath(buildLocalePath(params.locale, appRoutePaths.items));
  revalidatePath(buildLocalePath(params.locale, appRoutePaths.newItem));
  return { ok: true, data: { id: data.id } } satisfies ActionResult<MutationSuccess>;
}

export async function toggleItemActiveAction(params: {
  locale: Locale;
  tenantId: string;
  itemId: string;
  isActive: boolean;
}) {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("catalog_items")
    .update({ is_active: params.isActive })
    .eq("tenant_id", params.tenantId)
    .eq("id", params.itemId);

  if (error) {
    return { ok: false, error: error.message, code: error.code } satisfies ActionResult;
  }

  revalidatePath(buildLocalePath(params.locale, appRoutePaths.items));
  revalidatePath(buildLocalePath(params.locale, `/catalog/items/${params.itemId}`));
}

export async function saveTaxProfileAction(params: {
  locale: Locale;
  tenantId: string;
  taxProfileId?: string;
  values: TaxProfileFormValues;
}): Promise<ActionResult<MutationSuccess>> {
  const action = "saveTaxProfileAction";
  const parsed = taxProfileSchema.safeParse(params.values);

  if (!parsed.success) {
    const debug = makeDebug({ action, tenantId: params.tenantId, inputSummary: { taxProfileId: params.taxProfileId, code: params.values.code } });
    logActionError({ ...debug, error: "validation" });
    return { ok: false, error: "Validation failed", code: "validation", details: parsed.error.flatten(), debug };
  }

  const context = await getMutationContext(action, params.tenantId, {
    taxProfileId: params.taxProfileId,
    code: parsed.data.code,
    name: parsed.data.name,
    isDefault: parsed.data.isDefault,
  });
  if ("result" in context) {
    return context.result;
  }

  const { supabase, user, debug } = context;
  if (parsed.data.isDefault) {
    const { error: defaultResetError } = await supabase
      .from("tax_profiles")
      .update({ is_default: false })
      .eq("tenant_id", params.tenantId)
      .neq("id", params.taxProfileId ?? "");

    if (defaultResetError) {
      return supabaseFailure({ ...debug, dbOperation: "reset-default", table: "tax_profiles" }, defaultResetError);
    }
  }

  const payload = {
    tenant_id: params.tenantId,
    code: parsed.data.code,
    name: parsed.data.name,
    rate_percent: parsed.data.ratePercent,
    mode: parsed.data.mode,
    is_default: parsed.data.isDefault,
    is_active: parsed.data.isActive,
  };

  const operation = params.taxProfileId ? "update" : "insert";
  const mutationDebug = { ...debug, dbOperation: operation, table: "tax_profiles" };
  const query = params.taxProfileId
    ? supabase
        .from("tax_profiles")
        .update(payload)
        .eq("tenant_id", params.tenantId)
        .eq("id", params.taxProfileId)
    : supabase.from("tax_profiles").insert(payload);

  const { data, error } = await query.select("id, tenant_id, code").single();

  if (error) {
    return supabaseFailure(mutationDebug, error);
  }

  if (!data?.id) {
    const result = {
      ok: false,
      error: "Insert completed but no row was returned.",
      code: "missing-returned-row",
      debug: { ...mutationDebug, rowCount: 0 },
    } satisfies ActionResult<never>;
    logActionError({ ...result.debug, error: result.error });
    return result;
  }

  const verify = await verifyVisibleById({
    supabase,
    action,
    tenantId: params.tenantId,
    userId: user.id,
    table: "tax_profiles",
    id: data.id,
    select: "id, tenant_id, code",
  });
  if (!verify.ok) {
    return verify;
  }

  logActionSuccess({ ...mutationDebug, insertedId: data.id, rowCount: 1 });
  revalidatePath(buildLocalePath(params.locale, appRoutePaths.taxProfiles));
  return { ok: true, data: { id: data.id }, debug: { ...mutationDebug, insertedId: data.id, rowCount: 1 } };
}

export async function toggleTaxProfileActiveAction(params: {
  locale: Locale;
  tenantId: string;
  taxProfileId: string;
  isActive: boolean;
}) {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("tax_profiles")
    .update({ is_active: params.isActive })
    .eq("tenant_id", params.tenantId)
    .eq("id", params.taxProfileId);

  if (error) {
    return { ok: false, error: error.message, code: error.code } satisfies ActionResult;
  }

  revalidatePath(buildLocalePath(params.locale, appRoutePaths.taxProfiles));
}
