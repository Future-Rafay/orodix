import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { getCustomerLookups } from "@/features/catalog/server/repository";
import { CustomerForm } from "@/features/customers/components/customer-form";
import { getCustomerById } from "@/features/customers/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type EditCustomerPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function EditCustomerPage({ params }: EditCustomerPageProps) {
  const { locale: localeParam = "en", id } = (await params) ?? {};
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Customers.edit");
  const listT = await getTranslations("Customers.list");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const [{ paymentTerms, customerGroups }, customer] = await Promise.all([
    getCustomerLookups(currentTenant.id),
    getCustomerById(currentTenant.id, id),
  ]);

  if (!customer) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/customers"), label: listT("title") }}
        title={t("title")}
        description={t("description")}
      />
      <CustomerForm tenantId={currentTenant.id} customer={customer} paymentTerms={paymentTerms} customerGroups={customerGroups} />
    </div>
  );
}
