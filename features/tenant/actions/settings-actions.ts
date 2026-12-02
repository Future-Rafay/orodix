"use server";

import { revalidatePath } from "next/cache";

import { companySettingsSchema, type CompanySettingsValues } from "@/features/tenant/schemas";
import { buildLocalePath } from "@/lib/auth/paths";
import { appRoutePaths } from "@/lib/routes";
import type { Locale } from "@/lib/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SettingsActionResult = {
  status: "error";
  message: string;
};

export async function saveCompanySettingsAction(params: {
  locale: Locale;
  tenantId: string;
  values: CompanySettingsValues;
}) {
  const parsed = companySettingsSchema.safeParse(params.values);

  if (!parsed.success) {
    return { status: "error", message: "validation" } satisfies SettingsActionResult;
  }

  const supabase = await createSupabaseServerClient();
  const payload = {
    name: parsed.data.displayName,
    legal_name: parsed.data.legalName,
    tax_number: parsed.data.taxNumber || null,
    registration_number: parsed.data.registrationNumber || null,
    email: parsed.data.email,
    phone: parsed.data.phone,
    website: parsed.data.website || null,
    default_currency: parsed.data.defaultCurrency.toUpperCase(),
    timezone: parsed.data.timezone,
    default_locale: parsed.data.defaultLocale,
    address_line1: parsed.data.addressLine1,
    address_line2: parsed.data.addressLine2 || null,
    city: parsed.data.city,
    postal_code: parsed.data.postalCode,
    country: parsed.data.country,
    invoice_terms_default: parsed.data.invoiceTermsDefault || null,
    default_payment_terms_id: parsed.data.defaultPaymentTermId || null,
    payment_instructions: parsed.data.paymentInstructions || null,
    logo_path: parsed.data.logoPath || null,
  };

  const { data: updated, error } = await supabase.from("tenants").update(payload).eq("id", params.tenantId).select("id");

  if (error) {
    return { status: "error", message: "save-failed" } satisfies SettingsActionResult;
  }
  // RLS lets only owners/admins update the tenant; for anyone else the update silently changes 0 rows.
  if (!updated?.length) {
    return { status: "error", message: "forbidden" } satisfies SettingsActionResult;
  }

  revalidatePath(buildLocalePath(params.locale, appRoutePaths.company));
  revalidatePath(buildLocalePath(params.locale, appRoutePaths.dashboard));
}
