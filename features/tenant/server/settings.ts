import { cache } from "react";

import type { PaymentTermRecord } from "@/features/customers/types";
import type { TenantSettingsRecord } from "@/features/tenant/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const getTenantSettings = cache(async function getTenantSettings(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("tenants")
    .select(
      "id, name, slug, legal_name, tax_number, registration_number, email, phone, website, default_currency, timezone, default_locale, address_line1, address_line2, city, postal_code, country, invoice_terms_default, default_payment_terms_id, payment_instructions, logo_path, updated_at",
    )
    .eq("id", tenantId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data as TenantSettingsRecord | null;
});

export const listTenantPaymentTerms = cache(async function listTenantPaymentTerms(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("payment_terms")
    .select("id, tenant_id, name, days_due, description, is_default, is_active, created_at")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .order("is_default", { ascending: false })
    .order("days_due", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    throw error;
  }

  return (data ?? []) as PaymentTermRecord[];
});

export async function getSignedTenantLogoUrl(path: string | null) {
  if (!path) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage.from("tenant-assets").createSignedUrl(path, 3600);

  if (error) {
    return null;
  }

  return data.signedUrl;
}
