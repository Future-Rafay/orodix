import { getTranslations } from "next-intl/server";

import { ContextHelpLink } from "@/components/help/context-help-link";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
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
            <span className="rounded-full border bg-[var(--muted)] px-3 py-2 text-sm text-[var(--muted-foreground)]">
              {t("summary", { count: locations.length })}
            </span>
          </div>
        }
      />

      <InventoryLocationForm tenantId={currentTenant.id} branches={lookups.branches} defaultBranchId={currentBranch?.id} />

      <DataTableToolbar
        placeholder={t("searchPlaceholder")}
        searchValue={q}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: locations.length })}
        resetHref={buildLocalePath(locale, "/inventory/locations")}
        resetLabel={t("filters.reset")}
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

      {locations.length === 0 ? (
        <EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />
      ) : (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{t("columns.location")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.branch")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.description")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.default")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.state")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.updatedAt")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {locations.map((location) => (
                <TableRow key={location.id}>
                  <TableCell>
                    <div className="font-medium">{location.name}</div>
                    <div className="text-sm text-[var(--muted-foreground)]">{location.code}</div>
                  </TableCell>
                  <TableCell>{location.branch?.name ?? "-"}</TableCell>
                  <TableCell>{location.description || "-"}</TableCell>
                  <TableCell>
                    <StatusBadge
                      status={location.is_default ? "active" : "inactive"}
                      label={location.is_default ? t("defaults.default") : t("defaults.secondary")}
                    />
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      status={location.is_active ? "active" : "inactive"}
                      label={location.is_active ? t("states.active") : t("states.inactive")}
                    />
                  </TableCell>
                  <TableCell>{formatDate(location.updated_at, locale)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrapper>
      )}
    </div>
  );
}
