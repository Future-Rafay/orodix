import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { ItemForm } from "@/features/catalog/components/item-form";
import { getCatalogLookups, getItemById, getSignedProductImageUrl } from "@/features/catalog/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type EditItemPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function EditItemPage({ params }: EditItemPageProps) {
  const { locale: localeParam = "en", id } = (await params) ?? {};
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Catalog.items.edit");
  const listT = await getTranslations("Catalog.items");
  const { currentTenant, currentUserId, currentUserEmail } = await requireCurrentTenantContext(locale);
  const [{ categories, taxProfiles }, item] = await Promise.all([
    getCatalogLookups(currentTenant.id),
    getItemById(currentTenant.id, id),
  ]);

  if (!item) {
    notFound();
  }

  const imageUrl = await getSignedProductImageUrl(item.image_path);

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/catalog/items"), label: listT("title") }}
        title={t("title")}
        description={t("description")}
      />
      <ItemForm
        tenantId={currentTenant.id}
        currentUserId={currentUserId}
        currentUserEmail={currentUserEmail}
        item={item}
        categories={categories}
        taxProfiles={taxProfiles}
        imageUrl={imageUrl}
      />
    </div>
  );
}
