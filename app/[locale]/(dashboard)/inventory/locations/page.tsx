import { getTranslations } from "next-intl/server";
import { MapPin } from "lucide-react";

import { ContextHelpLink } from "@/components/help/context-help-link";
import { DataTable } from "@/components/layout/data-table";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { Select } from "@/components/ui/select";
import { InventoryLocationForm } from "@/features/inventory/components/inventory-location-form";
import { getInventoryLookups, listInventoryLocations } from "@/features/inventory/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatDate } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type InventoryLocationsPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; branch?: string; active?: string }>;
};

export default async function InventoryLocationsPage({ params, searchParams }: InventoryLocationsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { q, branch, active } = (await searchParams) ?? {};
  const t = await getTranslations("Inventory.locations");
  const { currentTenant, currentBranch } = await requireCurrentTenantContext(locale);
  const [lookups, locations] = await Promise.all([
    getInventoryLookups(currentTenant.id),
    listInventoryLocations({
      tenantId: currentTenant.id,
      branchId: branch,
      activeState: active,
      search: q,
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ContextHelpLink locale={locale} articleSlug="inventory-stock-movements" />
          </div>
        }
      />

      <InventoryLocationForm tenantId={currentTenant.id} branches={lookups.branches} defaultBranchId={currentBranch?.id} />

      <DataTableToolbar
        placeholder={t("searchPlaceholder")}
        searchValue={q}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: locations.length })}
        resetHref={q || branch || active ? buildLocalePath(locale, "/inventory/locations") : undefined}
        resetLabel={q || branch || active ? t("filters.reset") : undefined}
        filters={
          <>
            <Select name="branch" defaultValue={branch ?? ""}>
              <option value="">{t("filters.allBranches")}</option>
              {lookups.branches.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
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
        data={locations}
        rowKey={(location) => location.id}
        emptyState={<EmptyState icon={<MapPin />} title={t("emptyTitle")} description={t("emptyDescription")} />}
        columns={[
          {
            key: "location",
            header: t("columns.location"),
            mobile: "title",
            cell: (location) => (
              <div className="min-w-0">
                <div className="font-medium">{location.name}</div>
                <div className="text-sm font-normal text-muted-foreground">{location.code}</div>
              </div>
            ),
          },
          { key: "branch", header: t("columns.branch"), cell: (location) => location.branch?.name ?? "-" },
          { key: "description", header: t("columns.description"), className: "hidden xl:table-cell", mobile: "hidden", cell: (location) => location.description || "-" },
          {
            key: "default",
            header: t("columns.default"),
            cell: (location) => (
              <StatusBadge status={location.is_default ? "active" : "inactive"} label={location.is_default ? t("defaults.default") : t("defaults.secondary")} />
            ),
          },
          {
            key: "state",
            header: t("columns.state"),
            mobile: "badge",
            cell: (location) => (
              <StatusBadge status={location.is_active ? "active" : "inactive"} label={location.is_active ? t("states.active") : t("states.inactive")} />
            ),
          },
          { key: "updatedAt", header: t("columns.updatedAt"), className: "hidden lg:table-cell whitespace-nowrap", mobile: "hidden", cell: (location) => formatDate(location.updated_at, locale) },
        ]}
      />
    </div>
  );
}
