import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { FileText } from "lucide-react";

import { DataTable } from "@/components/layout/data-table";
import { EmptyState } from "@/components/layout/empty-state";
import { PageShell } from "@/components/layout/page-shell";
import { StatusBadge } from "@/components/layout/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCustomerLookups } from "@/features/catalog/server/repository";
import { CustomerPricingOverridesManager } from "@/features/customers/components/customer-pricing-overrides-manager";
import { getCustomerById } from "@/features/customers/server/repository";
import { isInvoiceOverdue } from "@/features/invoices/server/rules";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency, formatDate } from "@/lib/format";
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
        .select("id, document_number, status, total_amount, balance_amount, issue_date, due_date, currency_code")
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

  const customerGroupName = customerGroups.find((entry) => entry.id === customer.customer_group_id)?.name ?? "-";
  const paymentTermName = paymentTerms.find((entry) => entry.id === customer.default_payment_terms_id)?.name ?? "-";
  const customerGroupPrices = (groupPriceResult.data ?? []).filter(
    (entry) => entry.customer_group_id === customer.customer_group_id,
  );
  const customerPriceRules = customerPriceResult.data ?? [];
  const invoiceIds = new Set((invoiceResult.data ?? []).map((entry) => entry.id));
  const payments = (paymentResult.data ?? []).filter((entry) => invoiceIds.has(entry.invoice_id));

  const listT = await getTranslations("Customers.list");
  const invoiceT = await getTranslations("Invoices.list");
  const methodT = await getTranslations("Invoices.paymentForm");
  const invoices = invoiceResult.data ?? [];
  const invoiceCurrency = new Map(invoices.map((invoice) => [invoice.id, invoice.currency_code]));
  const reminderFee = customer.reminder_fee_override ? formatCurrency(customer.reminder_fee_override, locale, "CHF") : "-";

  return (
    <PageShell
      back={{ href: buildLocalePath(locale, "/customers"), label: listT("title") }}
      title={customer.display_name}
      meta={<StatusBadge status={customer.is_active ? "active" : "warning"} label={customer.is_active ? t("states.active") : t("states.inactive")} />}
      description={customer.email || undefined}
      primaryAction={
        <Link href={buildLocalePath(locale, `/customers/${customer.id}/edit`) as Route} className={buttonVariants()}>
          {t("edit")}
        </Link>
      }
      aside={
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">{t("tabs.settings")}</CardTitle>
              <CardDescription>{t("settingsDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4">
                <Field label={t("fields.reminderFee")} value={reminderFee} />
                <Field label={t("fields.remindersDisabled")} value={customer.reminders_disabled ? t("yes") : t("no")} />
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">{t("tabs.payments")}</CardTitle>
              <CardDescription>{t("paymentsDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              {payments.length ? (
                <ul className="divide-y divide-border">
                  {payments.map((payment) => (
                    <li key={payment.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">
                          {methodT.has(`methods.${payment.payment_method}`) ? methodT(`methods.${payment.payment_method}`) : payment.payment_method}
                        </p>
                        <p className="text-xs text-muted-foreground">{formatDate(payment.payment_date, locale)}</p>
                      </div>
                      <span className="text-sm font-medium tabular-nums">
                        {formatCurrency(Number(payment.amount), locale, invoiceCurrency.get(payment.invoice_id) ?? "CHF")}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">{t("emptyPayments")}</p>
              )}
            </CardContent>
          </Card>
        </>
      }
    >
      <Card>
        <CardHeader>
          <CardTitle>{t("tabs.overview")}</CardTitle>
          <CardDescription>{t("overviewDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Field label={t("fields.code")} value={customer.customer_code} />
            <Field label={t("fields.legalName")} value={customer.legal_name || "-"} />
            <Field label={t("fields.email")} value={customer.email || "-"} />
            <Field label={t("fields.phone")} value={customer.phone || "-"} />
            <Field label={t("fields.group")} value={customerGroupName} />
            <Field label={t("fields.paymentTerm")} value={paymentTermName} />
            <Field label={t("fields.locale")} value={customer.preferred_locale.toUpperCase()} />
            <Field label={t("fields.discount")} value={`${customer.default_discount_percent}%`} />
            <Field label={t("fields.taxNumber")} value={customer.tax_number || "-"} />
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("tabs.addresses")}</CardTitle>
          <CardDescription>{t("addressDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Field label={t("fields.billingAddress")} value={renderAddress(customer.billing_address as Record<string, string | undefined>) || "-"} />
            <Field label={t("fields.shippingAddress")} value={renderAddress(customer.shipping_address as Record<string, string | undefined>) || "-"} />
          </dl>
        </CardContent>
      </Card>
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold">{t("tabs.invoices")}</h2>
          <p className="text-sm text-muted-foreground">{t("invoicesDescription")}</p>
        </div>
        <DataTable
          data={invoices}
          rowKey={(invoice) => invoice.id}
          emptyState={<EmptyState icon={<FileText />} title={t("emptyInvoices")} description="" />}
          columns={[
            {
              key: "number",
              header: invoiceT("columns.number"),
              mobile: "title",
              cell: (invoice) => (
                <Link href={buildLocalePath(locale, `/sales/invoices/${invoice.id}`) as Route} className="font-medium hover:underline">
                  {invoice.document_number || invoiceT("draftNumber")}
                </Link>
              ),
            },
            { key: "date", header: invoiceT("columns.issueDate"), className: "whitespace-nowrap", cell: (invoice) => (invoice.issue_date ? formatDate(invoice.issue_date, locale) : "-") },
            {
              key: "status",
              header: invoiceT("columns.status"),
              mobile: "badge",
              cell: (invoice) => {
                const overdue = isInvoiceOverdue({ status: invoice.status, balanceAmount: Number(invoice.balance_amount), dueDate: invoice.due_date });
                const statusKey = overdue ? "overdue" : invoice.status;
                const tone = invoice.status === "paid" ? "paid" : invoice.status === "draft" ? "draft" : overdue ? "overdue" : "issued";
                return <StatusBadge status={tone} label={invoiceT.has(`statuses.${statusKey}`) ? invoiceT(`statuses.${statusKey}`) : statusKey} />;
              },
            },
            { key: "total", header: invoiceT("columns.total"), align: "right", cell: (invoice) => formatCurrency(Number(invoice.total_amount), locale, invoice.currency_code) },
            { key: "balance", header: t("fields.balance"), align: "right", cell: (invoice) => formatCurrency(Number(invoice.balance_amount), locale, invoice.currency_code) },
          ]}
        />
      </section>
      <Card>
        <CardHeader>
          <CardTitle>{t("tabs.pricingOverrides")}</CardTitle>
          <CardDescription>{t("pricingOverridesDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { key: "customerItemPrices", value: customerPriceResult.data?.length ?? 0 },
              { key: "customerGroupPrices", value: customerGroupPrices.length },
              { key: "discountRules", value: discountRuleResult.data?.length ?? 0 },
            ].map((entry) => (
              <div key={entry.key} className="rounded-md bg-muted/60 p-4">
                <div className="text-sm text-muted-foreground">{t(`fields.${entry.key}`)}</div>
                <div className="mt-1 text-2xl font-semibold tabular-nums">{entry.value}</div>
              </div>
            ))}
          </div>
          <CustomerPricingOverridesManager
            tenantId={currentTenant.id}
            customerId={customer.id}
            items={pricingItemsResult.data ?? []}
            priceRules={customerPriceRules}
          />
        </CardContent>
      </Card>
    </PageShell>
  );
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-medium break-words">{value}</dd>
    </div>
  );
}
