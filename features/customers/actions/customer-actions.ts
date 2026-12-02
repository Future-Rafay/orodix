"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { PostgrestError } from "@supabase/supabase-js";

import { logActionError, logActionStart, logActionSuccess, logSupabaseError } from "@/features/_shared/server/action-logger";
import type { ActionDebugInfo, ActionResult } from "@/features/_shared/types/action-result";
import {
  customerGroupItemPriceSchema,
  customerGroupSchema,
  customerItemPriceSchema,
  customerSchema,
  paymentTermSchema,
  type CustomerFormValues,
  type CustomerGroupItemPriceFormValues,
  type CustomerGroupFormValues,
  type CustomerItemPriceFormValues,
  type PaymentTermFormValues,
} from "@/features/customers/schemas";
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

function normalizeOptionalNumber(value: number | undefined) {
  return typeof value === "number" && !Number.isNaN(value) ? value : null;
}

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

// Keeps the original consent time, and never re-subscribes a customer who unsubscribed themselves.
async function resolveMarketingConsent(supabase: SupabaseServerClient, tenantId: string, customerId: string | undefined, wantsConsent: boolean) {
  const { data: existing } = customerId
    ? await supabase.from("customers").select("marketing_consent_at, marketing_opt_out_at").eq("tenant_id", tenantId).eq("id", customerId).maybeSingle()
    : { data: null };

  if (existing?.marketing_opt_out_at) return {};
  if (!wantsConsent) return { marketing_consent_at: null, marketing_consent_source: null };
  if (existing?.marketing_consent_at) return {};
  return { marketing_consent_at: new Date().toISOString(), marketing_consent_source: "admin" };
}

export async function saveCustomerAction(params: {
  locale: Locale;
  tenantId: string;
  customerId?: string;
  values: CustomerFormValues;
}) {
  const parsed = customerSchema.safeParse(params.values);

  if (!parsed.success) {
    return { status: "error", message: "validation" } satisfies MutationResponse;
  }

  const supabase = await createSupabaseServerClient();
  const payload = {
    tenant_id: params.tenantId,
    customer_code: parsed.data.customerCode,
    display_name: parsed.data.displayName,
    legal_name: parsed.data.legalName || null,
    email: parsed.data.email,
    phone: parsed.data.phone,
    tax_number: parsed.data.taxNumber || null,
    customer_group_id: parsed.data.customerGroupId,
    default_payment_terms_id: parsed.data.defaultPaymentTermId,
    default_discount_percent: parsed.data.defaultDiscountPercent,
    reminder_fee_override: normalizeOptionalNumber(parsed.data.reminderFeeOverride),
    reminders_disabled: parsed.data.remindersDisabled,
    preferred_locale: parsed.data.preferredLocale,
    is_active: parsed.data.isActive,
    billing_address: parsed.data.billingAddress,
    shipping_address: parsed.data.shippingAddress,
    ...(await resolveMarketingConsent(supabase, params.tenantId, params.customerId, parsed.data.marketingConsent ?? false)),
  };

  const query = params.customerId
    ? supabase
        .from("customers")
        .update(payload)
        .eq("tenant_id", params.tenantId)
        .eq("id", params.customerId)
    : supabase.from("customers").insert(payload);

  const { data, error } = params.customerId
    ? await query.select("id").maybeSingle()
    : await query.select("id").single();

  if (error) {
    return { status: "error", message: "save-failed" } satisfies MutationResponse;
  }

  const customerId = params.customerId ?? data?.id;

  revalidatePath(buildLocalePath(params.locale, appRoutePaths.customers));
  if (customerId) {
    revalidatePath(buildLocalePath(params.locale, `/customers/${customerId}`));
    redirect(buildLocalePath(params.locale, `/customers/${customerId}`));
  }

  redirect(buildLocalePath(params.locale, appRoutePaths.customers));
}

export async function toggleCustomerActiveAction(params: {
  locale: Locale;
  tenantId: string;
  customerId: string;
  isActive: boolean;
}) {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("customers")
    .update({ is_active: params.isActive })
    .eq("tenant_id", params.tenantId)
    .eq("id", params.customerId);

  if (error) {
    return { status: "error", message: "save-failed" } satisfies MutationResponse;
  }

  revalidatePath(buildLocalePath(params.locale, appRoutePaths.customers));
  revalidatePath(buildLocalePath(params.locale, `/customers/${params.customerId}`));
}

export async function saveCustomerGroupAction(params: {
  locale: Locale;
  tenantId: string;
  customerGroupId?: string;
  values: CustomerGroupFormValues;
}) {
  const parsed = customerGroupSchema.safeParse(params.values);

  if (!parsed.success) {
    return { status: "error", message: "validation" } satisfies MutationResponse;
  }

  const supabase = await createSupabaseServerClient();
  const payload = {
    tenant_id: params.tenantId,
    name: parsed.data.name,
    default_discount_percent: parsed.data.defaultDiscountPercent,
    is_active: parsed.data.isActive,
  };

  const query = params.customerGroupId
    ? supabase
        .from("customer_groups")
        .update(payload)
        .eq("tenant_id", params.tenantId)
        .eq("id", params.customerGroupId)
    : supabase.from("customer_groups").insert(payload);

  const { error } = await query;
  if (error) {
    return { status: "error", message: "save-failed" } satisfies MutationResponse;
  }

  revalidatePath(buildLocalePath(params.locale, appRoutePaths.customerGroups));
}

export async function toggleCustomerGroupActiveAction(params: {
  locale: Locale;
  tenantId: string;
  customerGroupId: string;
  isActive: boolean;
}) {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("customer_groups")
    .update({ is_active: params.isActive })
    .eq("tenant_id", params.tenantId)
    .eq("id", params.customerGroupId);

  if (error) {
    return { status: "error", message: "save-failed" } satisfies MutationResponse;
  }

  revalidatePath(buildLocalePath(params.locale, appRoutePaths.customerGroups));
}

export async function savePaymentTermAction(params: {
  locale: Locale;
  tenantId: string;
  paymentTermId?: string;
  values: PaymentTermFormValues;
}): Promise<ActionResult<MutationSuccess>> {
  const action = "savePaymentTermAction";
  const parsed = paymentTermSchema.safeParse(params.values);

  if (!parsed.success) {
    const debug = makeDebug({ action, tenantId: params.tenantId, inputSummary: { paymentTermId: params.paymentTermId, name: params.values.name } });
    logActionError({ ...debug, error: "validation" });
    return { ok: false, error: "Validation failed", code: "validation", details: parsed.error.flatten(), debug };
  }

  const context = await getMutationContext(action, params.tenantId, {
    paymentTermId: params.paymentTermId,
    name: parsed.data.name,
    daysDue: parsed.data.daysDue,
    isDefault: parsed.data.isDefault,
  });
  if ("result" in context) {
    return context.result;
  }

  const { supabase, user, debug } = context;
  const payload = {
    tenant_id: params.tenantId,
    name: parsed.data.name,
    description: parsed.data.description || null,
    days_due: parsed.data.daysDue,
    is_default: parsed.data.isDefault,
    is_active: parsed.data.isActive,
  };

  if (parsed.data.isDefault) {
    const { error: defaultResetError } = await supabase
      .from("payment_terms")
      .update({ is_default: false })
      .eq("tenant_id", params.tenantId)
      .neq("id", params.paymentTermId ?? "");

    if (defaultResetError) {
      return supabaseFailure({ ...debug, dbOperation: "reset-default", table: "payment_terms" }, defaultResetError);
    }
  }

  const operation = params.paymentTermId ? "update" : "insert";
  const mutationDebug = { ...debug, dbOperation: operation, table: "payment_terms" };
  const query = params.paymentTermId
    ? supabase
        .from("payment_terms")
        .update(payload)
        .eq("tenant_id", params.tenantId)
        .eq("id", params.paymentTermId)
    : supabase.from("payment_terms").insert(payload);

  const { data, error } = await query.select("id, tenant_id, name").single();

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
    table: "payment_terms",
    id: data.id,
    select: "id, tenant_id, name",
  });
  if (!verify.ok) {
    return verify;
  }

  logActionSuccess({ ...mutationDebug, insertedId: data.id, rowCount: 1 });
  revalidatePath(buildLocalePath(params.locale, appRoutePaths.customerPaymentTerms));
  return { ok: true, data: { id: data.id }, debug: { ...mutationDebug, insertedId: data.id, rowCount: 1 } };
}

export async function saveCustomerItemPriceAction(params: {
  locale: Locale;
  tenantId: string;
  customerId: string;
  priceRuleId?: string;
  values: CustomerItemPriceFormValues;
}) {
  const parsed = customerItemPriceSchema.safeParse(params.values);

  if (!parsed.success) {
    return { status: "error", message: "validation" } satisfies MutationResponse;
  }

  const supabase = await createSupabaseServerClient();
  const payload = {
    tenant_id: params.tenantId,
    customer_id: params.customerId,
    item_id: parsed.data.itemId,
    fixed_price: normalizeOptionalNumber(parsed.data.fixedPrice),
    discount_percent: normalizeOptionalNumber(parsed.data.discountPercent),
  };

  const query = params.priceRuleId
    ? supabase
        .from("customer_item_prices")
        .update(payload)
        .eq("tenant_id", params.tenantId)
        .eq("customer_id", params.customerId)
        .eq("id", params.priceRuleId)
    : supabase.from("customer_item_prices").insert(payload);

  const { error } = await query;

  if (error) {
    return { status: "error", message: "save-failed" } satisfies MutationResponse;
  }

  revalidatePath(buildLocalePath(params.locale, `/customers/${params.customerId}`));
  revalidatePath(buildLocalePath(params.locale, appRoutePaths.customerPricingRules));
}

export async function deleteCustomerItemPriceAction(params: {
  locale: Locale;
  tenantId: string;
  customerId: string;
  priceRuleId: string;
}) {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("customer_item_prices")
    .delete()
    .eq("tenant_id", params.tenantId)
    .eq("customer_id", params.customerId)
    .eq("id", params.priceRuleId);

  if (error) {
    return { status: "error", message: "save-failed" } satisfies MutationResponse;
  }

  revalidatePath(buildLocalePath(params.locale, `/customers/${params.customerId}`));
  revalidatePath(buildLocalePath(params.locale, appRoutePaths.customerPricingRules));
}

export async function saveCustomerGroupItemPriceAction(params: {
  locale: Locale;
  tenantId: string;
  customerGroupId: string;
  priceRuleId?: string;
  values: CustomerGroupItemPriceFormValues;
}) {
  const parsed = customerGroupItemPriceSchema.safeParse(params.values);

  if (!parsed.success) {
    return { status: "error", message: "validation" } satisfies MutationResponse;
  }

  const supabase = await createSupabaseServerClient();
  const payload = {
    tenant_id: params.tenantId,
    customer_group_id: params.customerGroupId,
    item_id: parsed.data.itemId,
    fixed_price: normalizeOptionalNumber(parsed.data.fixedPrice),
    discount_percent: normalizeOptionalNumber(parsed.data.discountPercent),
  };

  const query = params.priceRuleId
    ? supabase
        .from("customer_group_item_prices")
        .update(payload)
        .eq("tenant_id", params.tenantId)
        .eq("customer_group_id", params.customerGroupId)
        .eq("id", params.priceRuleId)
    : supabase.from("customer_group_item_prices").insert(payload);

  const { error } = await query;

  if (error) {
    return { status: "error", message: "save-failed" } satisfies MutationResponse;
  }

  revalidatePath(buildLocalePath(params.locale, appRoutePaths.customerPricingRules));
}

export async function deleteCustomerGroupItemPriceAction(params: {
  locale: Locale;
  tenantId: string;
  customerGroupId: string;
  priceRuleId: string;
}) {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("customer_group_item_prices")
    .delete()
    .eq("tenant_id", params.tenantId)
    .eq("customer_group_id", params.customerGroupId)
    .eq("id", params.priceRuleId);

  if (error) {
    return { status: "error", message: "save-failed" } satisfies MutationResponse;
  }

  revalidatePath(buildLocalePath(params.locale, appRoutePaths.customerPricingRules));
}

export async function togglePaymentTermActiveAction(params: {
  locale: Locale;
  tenantId: string;
  paymentTermId: string;
  isActive: boolean;
}) {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("payment_terms")
    .update({ is_active: params.isActive })
    .eq("tenant_id", params.tenantId)
    .eq("id", params.paymentTermId);

  if (error) {
    return { status: "error", message: "save-failed" } satisfies MutationResponse;
  }

  revalidatePath(buildLocalePath(params.locale, appRoutePaths.customerPaymentTerms));
}
