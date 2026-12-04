import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FolderTree, Wand2 } from "lucide-react";

import { DataTable } from "@/components/layout/data-table";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { CategoryRowActions } from "@/features/catalog/components/category-row-actions";
import { listCategories } from "@/features/catalog/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { appRoutes } from "@/lib/routes";
import { isLocale, type Locale } from "@/lib/i18n";

type CategoriesPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    q?: string;
    active?: string;
    level?: string;
  }>;
};

export default async function CategoriesPage({ params, searchParams }: CategoriesPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { q, active, level } = (await searchParams) ?? {};
  const t = await getTranslations("Catalog.categories");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const categories = await listCategories({
    tenantId: currentTenant.id,
    search: q,
    activeState: active,
    level,
  });
  const hasActiveFilters = Boolean(q || active || level);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link href={appRoutes.posTemplates(locale) as Route} className={buttonVariants({ variant: "outline" })}>
              <Wand2 />
              {t("fromTemplate")}
            </Link>
            <Link href={buildLocalePath(locale, "/catalog/categories/new") as Route} className={buttonVariants()}>
              {t("create")}
            </Link>
          </div>
        }
      />
      <DataTableToolbar
        placeholder={t("searchPlaceholder")}
        searchValue={q}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: categories.length })}
        resetHref={hasActiveFilters ? buildLocalePath(locale, "/catalog/categories") : undefined}
        resetLabel={hasActiveFilters ? t("filters.reset") : undefined}
        filters={
          <>
            <Select name="level" defaultValue={level ?? ""}>
              <option value="">{t("filters.allLevels")}</option>
              <option value="category">{t("levels.category")}</option>
              <option value="subcategory">{t("levels.subcategory")}</option>
            </Select>
            <Select name="active" defaultValue={active ?? ""}>
              <option value="">{t("filters.allStates")}</option>
              <option value="active">{t("states.active")}</option>
              <option value="inactive">{t("states.inactive")}</option>
            </Select>
          </>
        }
      />
      <DataTable
        data={categories}
        rowKey={(category) => category.id}
        rowActions={(category) => (
          <CategoryRowActions tenantId={currentTenant.id} categoryId={category.id} isActive={category.is_active} />
        )}
        emptyState={
          <EmptyState
            icon={<FolderTree />}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href={appRoutes.posTemplates(locale) as Route} className={buttonVariants()}>
                  <Wand2 />
                  {t("fromTemplate")}
                </Link>
                <Link href={buildLocalePath(locale, "/catalog/categories/new") as Route} className={buttonVariants({ variant: "outline" })}>
                  {t("create")}
                </Link>
              </div>
            }
          />
        }
        columns={[
          {
            key: "name",
            header: t("columns.name"),
            mobile: "title",
            cell: (category) => (
              <div>
                <div className="font-medium">{category.name_translations[locale] || category.name_translations.en}</div>
                {locale !== "en" && category.name_translations.en ? (
                  <div className="text-sm text-muted-foreground">{category.name_translations.en}</div>
                ) : null}
              </div>
            ),
          },
          { key: "level", header: t("columns.level"), cell: (category) => t(`levels.${category.level}`) },
          {
            key: "state",
            header: t("columns.state"),
            mobile: "badge",
            cell: (category) => (
              <StatusBadge status={category.is_active ? "active" : "warning"} label={category.is_active ? t("states.active") : t("states.inactive")} />
            ),
          },
        ]}
      />
    </div>
  );
}
