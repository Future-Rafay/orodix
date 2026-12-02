"use server";

import { revalidatePath } from "next/cache";
import type { PostgrestError } from "@supabase/supabase-js";

import { logActionError, logActionStart, logActionSuccess, logSupabaseError } from "@/features/_shared/server/action-logger";
import type { ActionDebugInfo, ActionResult } from "@/features/_shared/types/action-result";
import { productGroupItemSchema, productGroupSchema, type ProductGroupItemValues, type ProductGroupValues } from "@/features/ecommerce/schemas";
import { buildLocalePath } from "@/lib/auth/paths";
import { appRoutePaths } from "@/lib/routes";
import type { Locale } from "@/lib/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type MutationResponse = {
  status: "error";
  message: string;
};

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

function supabaseFailure(debug: ActionDebugInfo, error: PostgrestError): ActionResult<never> {
  logSupabaseError({ ...debug, supabaseError: error });
  return {
    ok: false,
    error: error.message,
    code: error.code,
    details: { details: error.details, hint: error.hint },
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

export async function saveProductGroupAction(params: {
  locale: Locale;
  tenantId: string;
  productGroupId?: string;
  values: ProductGroupValues;
}): Promise<ActionResult<MutationSuccess>> {
  const action = "saveProductGroupAction";
  const parsed = productGroupSchema.safeParse(params.values);

  if (!parsed.success) {
    const debug = makeDebug({ action, tenantId: params.tenantId, inputSummary: { productGroupId: params.productGroupId, code: params.values.code } });
    logActionError({ ...debug, error: "validation" });
    return { ok: false, error: "Validation failed", code: "validation", details: parsed.error.flatten(), debug };
  }

  const context = await getMutationContext(action, params.tenantId, {
    productGroupId: params.productGroupId,
    code: parsed.data.code,
    name: parsed.data.name,
    groupType: parsed.data.groupType,
  });
  if ("result" in context) {
    return context.result;
  }

  const { supabase, user, debug } = context;
  const payload = {
    tenant_id: params.tenantId,
    code: parsed.data.code,
    name: parsed.data.name,
    group_type: parsed.data.groupType,
    is_active: parsed.data.isActive,
  };

  const operation = params.productGroupId ? "update" : "insert";
  const mutationDebug = { ...debug, dbOperation: operation, table: "product_groups" };
  const query = params.productGroupId
    ? supabase
        .from("product_groups")
        .update(payload)
        .eq("tenant_id", params.tenantId)
        .eq("id", params.productGroupId)
    : supabase.from("product_groups").insert(payload);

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
    table: "product_groups",
    id: data.id,
    select: "id, tenant_id, code",
  });
  if (!verify.ok) {
    return verify;
  }

  logActionSuccess({ ...mutationDebug, insertedId: data.id, rowCount: 1 });
  revalidatePath(buildLocalePath(params.locale, appRoutePaths.productGrouping));
  return { ok: true, data: { id: data.id }, debug: { ...mutationDebug, insertedId: data.id, rowCount: 1 } };
}

export async function toggleProductGroupActiveAction(params: {
  locale: Locale;
  tenantId: string;
  productGroupId: string;
  isActive: boolean;
}) {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("product_groups")
    .update({ is_active: params.isActive })
    .eq("tenant_id", params.tenantId)
    .eq("id", params.productGroupId);

  if (error) {
    return { status: "error", message: "save-failed" } satisfies MutationResponse;
  }

  revalidatePath(buildLocalePath(params.locale, appRoutePaths.productGrouping));
}

export async function saveProductGroupItemAction(params: {
  locale: Locale;
  tenantId: string;
  productGroupId: string;
  productGroupItemId?: string;
  values: ProductGroupItemValues;
}) {
  const parsed = productGroupItemSchema.safeParse(params.values);

  if (!parsed.success) {
    return { status: "error", message: "validation" } satisfies MutationResponse;
  }

  const supabase = await createSupabaseServerClient();
  const payload = {
    tenant_id: params.tenantId,
    product_group_id: params.productGroupId,
    item_id: parsed.data.itemId,
    sort_order: parsed.data.sortOrder,
  };

  const query = params.productGroupItemId
    ? supabase
        .from("product_group_items")
        .update(payload)
        .eq("tenant_id", params.tenantId)
        .eq("product_group_id", params.productGroupId)
        .eq("id", params.productGroupItemId)
    : supabase.from("product_group_items").insert(payload);

  const { error } = await query;

  if (error) {
    return { status: "error", message: "save-failed" } satisfies MutationResponse;
  }

  revalidatePath(buildLocalePath(params.locale, appRoutePaths.productGrouping));
}

export async function deleteProductGroupItemAction(params: {
  locale: Locale;
  tenantId: string;
  productGroupId: string;
  productGroupItemId: string;
}) {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("product_group_items")
    .delete()
    .eq("tenant_id", params.tenantId)
    .eq("product_group_id", params.productGroupId)
    .eq("id", params.productGroupItemId);

  if (error) {
    return { status: "error", message: "save-failed" } satisfies MutationResponse;
  }

  revalidatePath(buildLocalePath(params.locale, appRoutePaths.productGrouping));
}
