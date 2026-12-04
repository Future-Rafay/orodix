import { getTranslations } from "next-intl/server";

import { CategoryForm } from "@/features/catalog/components/category-form";
import { listCategories } from "@/features/catalog/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { PageHeader } from "@/components/layout/page-header";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type NewCategoryPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function NewCategoryPage({ params }: NewCategoryPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Catalog.categories.new");
  const listT = await getTranslations("Catalog.categories");
  const { currentTenant, currentUserId, currentUserEmail } = await requireCurrentTenantContext(locale);
  const categories = await listCategories(currentTenant.id);

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/catalog/categories"), label: listT("title") }}
        title={t("title")}
        description={t("description")}
      />
      <CategoryForm tenantId={currentTenant.id} currentUserId={currentUserId} currentUserEmail={currentUserEmail} categories={categories} />
    </div>
  );
}
