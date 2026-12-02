import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { ItemForm } from "@/features/catalog/components/item-form";
import { getCatalogLookups } from "@/features/catalog/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type NewItemPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function NewItemPage({ params }: NewItemPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Catalog.items.new");
  const { currentTenant, currentUserId, currentUserEmail } = await requireCurrentTenantContext(locale);
  const { categories, taxProfiles } = await getCatalogLookups(currentTenant.id);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <ItemForm tenantId={currentTenant.id} currentUserId={currentUserId} currentUserEmail={currentUserEmail} categories={categories} taxProfiles={taxProfiles} />
    </div>
  );
}
