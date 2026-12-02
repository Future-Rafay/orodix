import { getTranslations } from "next-intl/server";

import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { PageHeader } from "@/components/layout/page-header";
import { Select } from "@/components/ui/select";
import { PaymentTermManager } from "@/features/customers/components/payment-term-manager";
import { listPaymentTerms } from "@/features/customers/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type CustomerPaymentTermsPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; active?: string }>;
};

export default async function CustomerPaymentTermsPage({ params, searchParams }: CustomerPaymentTermsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { q, active } = (await searchParams) ?? {};
  const t = await getTranslations("Customers.paymentTerms");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const paymentTerms = await listPaymentTerms({
    tenantId: currentTenant.id,
    search: q,
    activeState: active,
  });

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <DataTableToolbar
        placeholder={t("searchPlaceholder")}
        searchValue={q}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: paymentTerms.length })}
        resetHref={buildLocalePath(locale, "/customers/payment-terms")}
        resetLabel={t("filters.reset")}
        filters={
          <Select name="active" defaultValue={active ?? ""}>
            <option value="">{t("filters.allStates")}</option>
            <option value="active">{t("states.active")}</option>
            <option value="inactive">{t("states.inactive")}</option>
          </Select>
        }
      />
      <PaymentTermManager tenantId={currentTenant.id} paymentTerms={paymentTerms} />
    </div>
  );
}
