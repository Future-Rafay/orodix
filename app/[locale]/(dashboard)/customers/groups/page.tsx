import { getTranslations } from "next-intl/server";

import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { PageHeader } from "@/components/layout/page-header";
import { Select } from "@/components/ui/select";
import { CustomerGroupManager } from "@/features/customers/components/customer-group-manager";
import { listCustomerGroups } from "@/features/customers/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type CustomerGroupsPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; active?: string }>;
};

export default async function CustomerGroupsPage({ params, searchParams }: CustomerGroupsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { q, active } = (await searchParams) ?? {};
  const t = await getTranslations("Customers.groups");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const groups = await listCustomerGroups({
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
        summary={t("summary", { count: groups.length })}
        resetHref={buildLocalePath(locale, "/customers/groups")}
        resetLabel={t("filters.reset")}
        filters={
          <Select name="active" defaultValue={active ?? ""}>
            <option value="">{t("filters.allStates")}</option>
            <option value="active">{t("states.active")}</option>
            <option value="inactive">{t("states.inactive")}</option>
          </Select>
        }
      />
      <CustomerGroupManager tenantId={currentTenant.id} groups={groups} />
    </div>
  );
}
