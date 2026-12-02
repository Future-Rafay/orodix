import { getTranslations } from "next-intl/server";

import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { PageHeader } from "@/components/layout/page-header";
import { Select } from "@/components/ui/select";
import { ProductGroupManager } from "@/features/ecommerce/components/product-group-manager";
import { listProductGroupItems, listProductGroupItemsCatalog, listProductGroups } from "@/features/ecommerce/server/product-groups";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type ProductGroupingPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; active?: string; group?: string }>;
};

export default async function ProductGroupingPage({ params, searchParams }: ProductGroupingPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { q, active, group } = (await searchParams) ?? {};
  const t = await getTranslations("Catalog.productGrouping");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const [groups, assignments, items] = await Promise.all([
    listProductGroups({ tenantId: currentTenant.id, search: q, activeState: active }),
    listProductGroupItems({ tenantId: currentTenant.id, productGroupId: group }),
    listProductGroupItemsCatalog({ tenantId: currentTenant.id }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <DataTableToolbar
        placeholder={t("searchPlaceholder")}
        searchValue={q}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: groups.length })}
        resetHref={buildLocalePath(locale, "/catalog/product-grouping")}
        resetLabel={t("filters.reset")}
        filters={
          <>
            <Select name="active" defaultValue={active ?? ""}>
              <option value="">{t("filters.allStates")}</option>
              <option value="active">{t("states.active")}</option>
              <option value="inactive">{t("states.inactive")}</option>
            </Select>
            <Select name="group" defaultValue={group ?? ""}>
              <option value="">{t("filters.selectGroup")}</option>
              {groups.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </Select>
          </>
        }
      />
      <ProductGroupManager
        tenantId={currentTenant.id}
        groups={groups}
        assignments={assignments}
        items={items}
        selectedGroupId={group}
      />
    </div>
  );
}
