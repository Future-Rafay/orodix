"use server";

import { revalidatePath } from "next/cache";

import {
  inventoryLocationSchema,
  stockAdjustmentSchema,
  type InventoryLocationFormValues,
  type StockAdjustmentFormValues,
} from "@/features/inventory/schemas";
import { logActionError } from "@/features/_shared/server/action-logger";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type MutationResponse = {
  status: "error";
  message: string;
};

async function assertInventoryMutationAccess(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw userError;
  }

  if (!user) {
    throw new Error("forbidden");
  }

  const { data, error } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("is_active", true)
    .eq("tenant_id", tenantId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data || !["owner", "admin", "manager"].includes(data.role)) {
    throw new Error("forbidden");
  }

  return user.id;
}

export async function saveInventoryLocationAction(params: {
  locale: Locale;
  tenantId: string;
  locationId?: string;
  values: InventoryLocationFormValues;
}) {
  const parsed = inventoryLocationSchema.safeParse(params.values);

  if (!parsed.success) {
    return { status: "error", message: "validation" } satisfies MutationResponse;
  }

  try {
    await assertInventoryMutationAccess(params.tenantId);
  } catch {
    return { status: "error", message: "forbidden" } satisfies MutationResponse;
  }

  const supabase = await createSupabaseServerClient();

  if (parsed.data.isDefault) {
    const { error: clearDefaultError } = await supabase
      .from("inventory_locations")
      .update({ is_default: false })
      .eq("tenant_id", params.tenantId)
      .eq("branch_id", parsed.data.branchId);

    if (clearDefaultError) {
      return { status: "error", message: "save-failed" } satisfies MutationResponse;
    }
  }

  const payload = {
    tenant_id: params.tenantId,
    branch_id: parsed.data.branchId,
    code: parsed.data.code.toUpperCase(),
    name: parsed.data.name,
    description: parsed.data.description || null,
    is_active: parsed.data.isActive,
    is_default: parsed.data.isDefault,
  };

  const query = params.locationId
    ? supabase.from("inventory_locations").update(payload).eq("tenant_id", params.tenantId).eq("id", params.locationId)
    : supabase.from("inventory_locations").insert(payload);

  const { error } = await query;

  if (error) {
    return { status: "error", message: "save-failed" } satisfies MutationResponse;
  }

  revalidatePath(buildLocalePath(params.locale, "/inventory/locations"));
}

export async function postInventoryAdjustmentAction(params: {
  locale: Locale;
  tenantId: string;
  values: StockAdjustmentFormValues;
}) {
  const parsed = stockAdjustmentSchema.safeParse(params.values);

  if (!parsed.success) {
    return { status: "error", message: "validation" } satisfies MutationResponse;
  }

  let actorId: string;
  try {
    actorId = await assertInventoryMutationAccess(params.tenantId);
  } catch {
    return { status: "error", message: "forbidden" } satisfies MutationResponse;
  }

  const supabase = await createSupabaseServerClient();

  const { data: item, error: itemError } = await supabase
    .from("catalog_items")
    .select("unit_of_measure")
    .eq("tenant_id", params.tenantId)
    .eq("id", parsed.data.itemId)
    .maybeSingle();

  if (itemError || !item) {
    return { status: "error", message: "item-not-found" } satisfies MutationResponse;
  }

  const { error } = await supabase.rpc("post_inventory_adjustment", {
    p_tenant_id: params.tenantId,
    p_branch_id: parsed.data.branchId,
    p_location_id: parsed.data.locationId,
    p_item_id: parsed.data.itemId,
    p_actor_id: actorId,
    p_quantity_delta: parsed.data.quantityDelta,
    p_unit_snapshot: item.unit_of_measure,
    p_reason: parsed.data.reason,
    p_notes: parsed.data.notes || null,
  });

  if (error) {
    logActionError({ action: "postInventoryAdjustment", tenantId: params.tenantId, error: error.message, supabaseError: error });
    return { status: "error", message: "save-failed" } satisfies MutationResponse;
  }

  revalidatePath(buildLocalePath(params.locale, "/inventory/adjustments"));
  revalidatePath(buildLocalePath(params.locale, "/inventory/stock-overview"));
  revalidatePath(buildLocalePath(params.locale, "/reports/stock"));
}
