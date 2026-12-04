import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { CustomerForm } from "@/features/customers/components/customer-form";
import { getCustomerLookups } from "@/features/catalog/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type NewCustomerPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function NewCustomerPage({ params }: NewCustomerPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Customers.new");
  const listT = await getTranslations("Customers.list");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const { paymentTerms, customerGroups } = await getCustomerLookups(currentTenant.id);

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/customers"), label: listT("title") }}
        title={t("title")}
        description={t("description")}
      />
      <CustomerForm tenantId={currentTenant.id} paymentTerms={paymentTerms} customerGroups={customerGroups} />
    </div>
  );
}
