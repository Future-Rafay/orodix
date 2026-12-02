import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCustomerLookups } from "@/features/catalog/server/repository";
import { CustomerPricingOverridesManager } from "@/features/customers/components/customer-pricing-overrides-manager";
import { getCustomerById } from "@/features/customers/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type CustomerDetailPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

function renderAddress(address: Record<string, string | undefined>) {
  return [
    address.company,
    address.contactName,
    address.line1,
    address.line2,
    `${address.postalCode} ${address.city}`,
    address.region,
    address.country,
  ]
    .filter(Boolean)
    .join(", ");
}

export default async function CustomerDetailPage({ params }: CustomerDetailPageProps) {
  const { locale: localeParam = "en", id } = (await params) ?? {};
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Customers.detail");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const supabase = await createSupabaseServerClient();
  const [
    { paymentTerms, customerGroups },
    customer,
    customerPriceResult,
    groupPriceResult,
    discountRuleResult,
    invoiceResult,
    paymentResult,
    pricingItemsResult,
  ] =
    await Promise.all([
      getCustomerLookups(currentTenant.id),
      getCustomerById(currentTenant.id, id),
      supabase
        .from("customer_item_prices")
        .select("id, tenant_id, customer_id, item_id, fixed_price, discount_percent, created_at")
        .eq("tenant_id", currentTenant.id)
        .eq("customer_id", id),
      supabase
        .from("customer_group_item_prices")
        .select("id, customer_group_id")
        .eq("tenant_id", currentTenant.id),
      supabase.from("discount_rules").select("id").eq("tenant_id", currentTenant.id).eq("customer_id", id),
      supabase
        .from("invoices")
        .select("id, document_number, status, total_amount, balance_amount, issue_date")
        .eq("tenant_id", currentTenant.id)
        .eq("customer_id", id)
        .order("issue_date", { ascending: false })
        .limit(5),
      supabase
        .from("invoice_payments")
        .select("id, invoice_id, amount, payment_date, payment_method")
        .eq("tenant_id", currentTenant.id)
        .order("payment_date", { ascending: false })
        .limit(20),
      supabase
        .from("catalog_items")
        .select(
          "id, tenant_id, sku, barcode, item_type, name_translations, description_translations, category_id, subcategory_id, unit_of_measure, tax_profile_id, base_price, cost_price, track_inventory, allow_negative_stock, reorder_level, is_active, image_path, created_at, updated_at",
        )
        .eq("tenant_id", currentTenant.id)
        .eq("is_active", true)
        .order("sku"),
    ]);

  if (!customer) {
    notFound();
  }

  const sections = [
    { id: "overview", label: t("tabs.overview") },
    { id: "addresses", label: t("tabs.addresses") },
    { id: "pricing-overrides", label: t("tabs.pricingOverrides") },
    { id: "invoices", label: t("tabs.invoices") },
    { id: "payments", label: t("tabs.payments") },
    { id: "settings", label: t("tabs.settings") },
  ];
  const customerGroupName = customerGroups.find((entry) => entry.id === customer.customer_group_id)?.name ?? "-";
  const paymentTermName = paymentTerms.find((entry) => entry.id === customer.default_payment_terms_id)?.name ?? "-";
  const customerGroupPrices = (groupPriceResult.data ?? []).filter(
    (entry) => entry.customer_group_id === customer.customer_group_id,
  );
  const customerPriceRules = customerPriceResult.data ?? [];
  const invoiceIds = new Set((invoiceResult.data ?? []).map((entry) => entry.id));
  const payments = (paymentResult.data ?? []).filter((entry) => invoiceIds.has(entry.invoice_id));

  return (
    <div className="space-y-6">
      <PageHeader
        title={customer.display_name}
        description={customer.email}
        action={
          <Link href={buildLocalePath(locale, `/customers/${customer.id}/edit`) as Route} className={buttonVariants()}>
            {t("edit")}
          </Link>
        }
      />
      <nav className="flex flex-wrap gap-2 rounded-[24px] border border-white/70 bg-white/88 p-3">
        {sections.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
          >
            {section.label}
          </a>
        ))}
      </nav>
      <div className="grid gap-6">
        <Card id="overview" className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("tabs.overview")}</CardTitle>
            <CardDescription>{t("overviewDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.code")}</div><div className="font-medium">{customer.customer_code}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.email")}</div><div className="font-medium">{customer.email}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.phone")}</div><div className="font-medium">{customer.phone}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.group")}</div><div className="font-medium">{customerGroupName}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.paymentTerm")}</div><div className="font-medium">{paymentTermName}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.locale")}</div><div className="font-medium">{customer.preferred_locale.toUpperCase()}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.discount")}</div><div className="font-medium">{customer.default_discount_percent}%</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.reminderFee")}</div><div className="font-medium">{customer.reminder_fee_override ? formatCurrency(customer.reminder_fee_override, locale, "CHF") : "-"}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.status")}</div><div className="font-medium"><StatusBadge status={customer.is_active ? "active" : "warning"} label={customer.is_active ? t("states.active") : t("states.inactive")} /></div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.taxNumber")}</div><div className="font-medium">{customer.tax_number || "-"}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.legalName")}</div><div className="font-medium">{customer.legal_name || "-"}</div></div>
          </CardContent>
        </Card>
        <Card id="addresses" className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("tabs.addresses")}</CardTitle>
            <CardDescription>{t("addressDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.billingAddress")}</div><div className="font-medium">{renderAddress(customer.billing_address as Record<string, string | undefined>)}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.shippingAddress")}</div><div className="font-medium">{renderAddress(customer.shipping_address as Record<string, string | undefined>)}</div></div>
          </CardContent>
        </Card>
        <Card id="pricing-overrides" className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("tabs.pricingOverrides")}</CardTitle>
            <CardDescription>{t("pricingOverridesDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border bg-[var(--muted)] p-4"><div className="text-sm text-[var(--muted-foreground)]">{t("fields.customerItemPrices")}</div><div className="mt-2 text-2xl font-semibold">{customerPriceResult.data?.length ?? 0}</div></div>
            <div className="rounded-2xl border bg-[var(--muted)] p-4"><div className="text-sm text-[var(--muted-foreground)]">{t("fields.customerGroupPrices")}</div><div className="mt-2 text-2xl font-semibold">{customerGroupPrices.length}</div></div>
            <div className="rounded-2xl border bg-[var(--muted)] p-4"><div className="text-sm text-[var(--muted-foreground)]">{t("fields.discountRules")}</div><div className="mt-2 text-2xl font-semibold">{discountRuleResult.data?.length ?? 0}</div></div>
            <div className="md:col-span-3">
              <CustomerPricingOverridesManager
                tenantId={currentTenant.id}
                customerId={customer.id}
                items={pricingItemsResult.data ?? []}
                priceRules={customerPriceRules}
              />
            </div>
          </CardContent>
        </Card>
        <Card id="invoices" className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("tabs.invoices")}</CardTitle>
            <CardDescription>{t("invoicesDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {invoiceResult.data?.length ? invoiceResult.data.map((invoice) => (
              <div key={invoice.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3">
                <div>
                  <div className="font-medium">{invoice.document_number || invoice.id}</div>
                  <div className="text-sm text-[var(--muted-foreground)]">{invoice.issue_date}</div>
                </div>
                <div className="text-sm">{invoice.status}</div>
                <div className="text-right text-sm">
                  <div>{formatCurrency(Number(invoice.total_amount), locale, "CHF")}</div>
                  <div className="text-[var(--muted-foreground)]">{t("fields.balance")}: {formatCurrency(Number(invoice.balance_amount), locale, "CHF")}</div>
                </div>
              </div>
            )) : (
              <div className="rounded-2xl border border-dashed bg-[var(--muted)] p-6 text-sm text-[var(--muted-foreground)]">
                {t("emptyInvoices")}
              </div>
            )}
          </CardContent>
        </Card>
        <Card id="payments" className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("tabs.payments")}</CardTitle>
            <CardDescription>{t("paymentsDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {payments.length ? payments.map((payment) => (
              <div key={payment.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3">
                <div>
                  <div className="font-medium">{payment.payment_method}</div>
                  <div className="text-sm text-[var(--muted-foreground)]">{payment.payment_date}</div>
                </div>
                <div className="font-medium">{formatCurrency(Number(payment.amount), locale, "CHF")}</div>
              </div>
            )) : (
              <div className="rounded-2xl border border-dashed bg-[var(--muted)] p-6 text-sm text-[var(--muted-foreground)]">
                {t("emptyPayments")}
              </div>
            )}
          </CardContent>
        </Card>
        <Card id="settings" className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("tabs.settings")}</CardTitle>
            <CardDescription>{t("settingsDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.reminderFee")}</div><div className="font-medium">{customer.reminder_fee_override ? formatCurrency(customer.reminder_fee_override, locale, "CHF") : "-"}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.remindersDisabled")}</div><div className="font-medium">{customer.reminders_disabled ? t("yes") : t("no")}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.status")}</div><div className="font-medium">{customer.is_active ? t("states.active") : t("states.inactive")}</div></div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
