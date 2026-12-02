import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Wand2 } from "lucide-react";

import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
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
            <Link href={appRoutes.posTemplates(locale) as Route} className={buttonVariants({ variant: "secondary" })}>
              <Wand2 className="size-4" />
              Start from business template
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
        actions={
          <Link href={buildLocalePath(locale, "/catalog/categories/new") as Route} className={buttonVariants()}>
            {t("create")}
          </Link>
        }
      />
      {categories.length === 0 ? (
        <EmptyState
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link href={appRoutes.posTemplates(locale) as Route} className={buttonVariants()}>
                <Wand2 className="size-4" />
                Start from business template
              </Link>
              <Link href={buildLocalePath(locale, "/catalog/categories/new") as Route} className={buttonVariants({ variant: "secondary" })}>
                {t("create")}
              </Link>
            </div>
          }
        />
      ) : (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{t("columns.name")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.level")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.state")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.actions")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {categories.map((category) => (
                <TableRow key={category.id}>
                  <TableCell>
                    <div className="font-medium">{category.name_translations[locale] || category.name_translations.en}</div>
                    <div className="text-sm text-[var(--muted-foreground)]">{category.name_translations.en}</div>
                  </TableCell>
                  <TableCell>{t(`levels.${category.level}`)}</TableCell>
                  <TableCell>
                    <StatusBadge status={category.is_active ? "active" : "warning"} label={category.is_active ? t("states.active") : t("states.inactive")} />
                  </TableCell>
                  <TableCell>
                    <CategoryRowActions tenantId={currentTenant.id} categoryId={category.id} isActive={category.is_active} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrapper>
      )}
    </div>
  );
}
