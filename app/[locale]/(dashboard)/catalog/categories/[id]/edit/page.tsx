import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { CategoryForm } from "@/features/catalog/components/category-form";
import { getCategoryById, listCategories } from "@/features/catalog/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type EditCategoryPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function EditCategoryPage({ params }: EditCategoryPageProps) {
  const { locale: localeParam = "en", id } = (await params) ?? {};
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Catalog.categories.edit");
  const listT = await getTranslations("Catalog.categories");
  const { currentTenant, currentUserId, currentUserEmail } = await requireCurrentTenantContext(locale);
  const [category, categories] = await Promise.all([
    getCategoryById(currentTenant.id, id),
    listCategories(currentTenant.id),
  ]);

  if (!category) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/catalog/categories"), label: listT("title") }}
        title={t("title")}
        description={t("description")}
      />
      <CategoryForm
        tenantId={currentTenant.id}
        currentUserId={currentUserId}
        currentUserEmail={currentUserEmail}
        category={category}
        categories={categories}
      />
    </div>
  );
}
