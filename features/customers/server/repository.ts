import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ilikeValue } from "@/lib/postgrest";
import type {
  CustomerGroupItemPriceRecord,
  CustomerGroupRecord,
  CustomerItemPriceRecord,
  CustomerRecord,
  PaymentTermRecord,
} from "@/features/customers/types";
import type { ItemRecord } from "@/features/catalog/types";

function scoreCustomerMatch(customer: CustomerRecord, search: string) {
  const term = search.trim().toLowerCase();

  if (!term) {
    return 0;
  }

  const candidates = [
    customer.customer_code,
    customer.display_name,
    customer.legal_name ?? "",
    customer.email,
    customer.phone,
  ].map((value) => value.toLowerCase());

  if (candidates.some((value) => value === term)) {
    return 0;
  }

  if (candidates.some((value) => value.startsWith(term))) {
    return 1;
  }

  if (candidates.some((value) => value.includes(term))) {
    return 2;
  }

  return 3;
}

export async function listCustomers(params: {
  tenantId: string;
  search?: string;
  customerGroupId?: string;
  locale?: string;
  activeState?: string;
  remindersDisabled?: string;
}) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("customers")
    .select(
      "id, tenant_id, customer_code, display_name, legal_name, email, phone, tax_number, customer_group_id, default_payment_terms_id, default_discount_percent, reminder_fee_override, reminders_disabled, preferred_locale, billing_address, shipping_address, is_active, created_at, updated_at",
    )
    .eq("tenant_id", params.tenantId)
    .order("created_at", { ascending: false });

  if (params.customerGroupId) {
    query = query.eq("customer_group_id", params.customerGroupId);
  }

  if (params.locale) {
    query = query.eq("preferred_locale", params.locale);
  }

  if (params.activeState === "active") {
    query = query.eq("is_active", true);
  }

  if (params.activeState === "inactive") {
    query = query.eq("is_active", false);
  }

  if (params.remindersDisabled === "yes") {
    query = query.eq("reminders_disabled", true);
  }

  if (params.remindersDisabled === "no") {
    query = query.eq("reminders_disabled", false);
  }

  if (params.search?.trim()) {
    const term = params.search.trim();
    query = query.or(
      `customer_code.ilike.${ilikeValue(term)},display_name.ilike.${ilikeValue(term)},legal_name.ilike.${ilikeValue(term)},email.ilike.${ilikeValue(term)},phone.ilike.${ilikeValue(term)}`,
    );
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  const customers = (data ?? []) as CustomerRecord[];

  if (!params.search?.trim()) {
    return customers;
  }

  return [...customers].sort((left, right) => {
    const scoreDelta = scoreCustomerMatch(left, params.search!) - scoreCustomerMatch(right, params.search!);

    if (scoreDelta !== 0) {
      return scoreDelta;
    }

    return left.customer_code.localeCompare(right.customer_code);
  });
}

export async function getCustomerById(tenantId: string, customerId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("customers")
    .select(
      "id, tenant_id, customer_code, display_name, legal_name, email, phone, tax_number, customer_group_id, default_payment_terms_id, default_discount_percent, reminder_fee_override, reminders_disabled, preferred_locale, billing_address, shipping_address, is_active, marketing_consent_at, marketing_opt_out_at, created_at, updated_at",
    )
    .eq("tenant_id", tenantId)
    .eq("id", customerId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data as CustomerRecord | null;
}

export async function listCustomerGroups(params: {
  tenantId: string;
  search?: string;
  activeState?: string;
}) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("customer_groups")
    .select("id, tenant_id, name, default_discount_percent, is_active, created_at, updated_at")
    .eq("tenant_id", params.tenantId)
    .order("name", { ascending: true });

  if (params.activeState === "active") {
    query = query.eq("is_active", true);
  }

  if (params.activeState === "inactive") {
    query = query.eq("is_active", false);
  }

  if (params.search?.trim()) {
    query = query.ilike("name", `%${params.search.trim()}%`);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return (data ?? []) as CustomerGroupRecord[];
}

export async function listPaymentTerms(params: {
  tenantId: string;
  search?: string;
  activeState?: string;
}) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("payment_terms")
    .select("id, tenant_id, name, days_due, description, is_default, is_active, created_at, updated_at")
    .eq("tenant_id", params.tenantId)
    .order("is_default", { ascending: false })
    .order("days_due", { ascending: true })
    .order("name", { ascending: true });

  if (params.activeState === "active") {
    query = query.eq("is_active", true);
  }

  if (params.activeState === "inactive") {
    query = query.eq("is_active", false);
  }

  if (params.search?.trim()) {
    const term = params.search.trim();
    query = query.or(`name.ilike.${ilikeValue(term)},description.ilike.${ilikeValue(term)}`);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return (data ?? []) as PaymentTermRecord[];
}

export async function listCustomerItemPrices(params: {
  tenantId: string;
  customerId: string;
}) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("customer_item_prices")
    .select("id, tenant_id, customer_id, item_id, fixed_price, discount_percent, created_at")
    .eq("tenant_id", params.tenantId)
    .eq("customer_id", params.customerId)
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return (data ?? []) as CustomerItemPriceRecord[];
}

export async function listCustomerGroupItemPrices(params: {
  tenantId: string;
  customerGroupId?: string;
}) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("customer_group_item_prices")
    .select("id, tenant_id, customer_group_id, item_id, fixed_price, discount_percent, created_at")
    .eq("tenant_id", params.tenantId)
    .order("created_at", { ascending: false });

  if (params.customerGroupId) {
    query = query.eq("customer_group_id", params.customerGroupId);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return (data ?? []) as CustomerGroupItemPriceRecord[];
}

export async function listPricingRuleItems(params: {
  tenantId: string;
  activeOnly?: boolean;
}) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("catalog_items")
    .select(
      "id, tenant_id, sku, barcode, item_type, name_translations, description_translations, category_id, subcategory_id, unit_of_measure, tax_profile_id, base_price, cost_price, track_inventory, allow_negative_stock, reorder_level, is_active, image_path, created_at, updated_at",
    )
    .eq("tenant_id", params.tenantId)
    .order("sku", { ascending: true });

  if (params.activeOnly) {
    query = query.eq("is_active", true);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return (data ?? []) as ItemRecord[];
}
