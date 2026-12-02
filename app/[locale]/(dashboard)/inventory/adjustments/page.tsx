import { getTranslations } from "next-intl/server";

import { ContextHelpLink } from "@/components/help/context-help-link";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { StockAdjustmentForm } from "@/features/inventory/components/stock-adjustment-form";
import { getInventoryLookups, listInventoryAdjustments } from "@/features/inventory/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatDate } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type InventoryAdjustmentsPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; branch?: string; location?: string }>;
};

function getSignedQuantity(value: number) {
  return value > 0 ? `+${value}` : `${value}`;
}

export default async function InventoryAdjustmentsPage({ params, searchParams }: InventoryAdjustmentsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { q, branch, location } = (await searchParams) ?? {};
  const t = await getTranslations("Inventory.adjustments");
  const { currentTenant, currentBranch } = await requireCurrentTenantContext(locale);
  const [lookups, adjustments] = await Promise.all([
    getInventoryLookups(currentTenant.id),
    listInventoryAdjustments({
      tenantId: currentTenant.id,
      branchId: branch,
      locationId: location,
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
              {t("summary", { count: adjustments.length })}
            </span>
          </div>
        }
      />

      <StockAdjustmentForm
        tenantId={currentTenant.id}
        branches={lookups.branches}
        locations={lookups.locations}
        items={lookups.items}
        defaultBranchId={currentBranch?.id}
      />

      <DataTableToolbar
        placeholder={t("searchPlaceholder")}
        searchValue={q}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: adjustments.length })}
        resetHref={buildLocalePath(locale, "/inventory/adjustments")}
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
            <Select name="location" defaultValue={location ?? ""}>
              <option value="">{t("filters.allLocations")}</option>
              {lookups.locations.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </Select>
          </>
        }
      />

      {adjustments.length === 0 ? (
        <EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />
      ) : (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{t("columns.item")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.branch")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.location")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.reason")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.quantity")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.postedAt")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {adjustments.map((adjustment) => (
                <TableRow key={adjustment.id}>
                  <TableCell>
                    <div className="font-medium">{adjustment.item?.name_translations?.[locale] || adjustment.item?.name_translations?.en || adjustment.item?.sku || "-"}</div>
                    <div className="text-sm text-[var(--muted-foreground)]">{adjustment.item?.sku ?? adjustment.unit_snapshot}</div>
                  </TableCell>
                  <TableCell>{adjustment.branch?.name ?? "-"}</TableCell>
                  <TableCell>{adjustment.location?.name ?? t("form.unassigned")}</TableCell>
                  <TableCell>{String(adjustment.metadata?.reason ?? "-")}</TableCell>
                  <TableCell className="numeric-cell">{getSignedQuantity(Number(adjustment.quantity_delta))}</TableCell>
                  <TableCell>{formatDate(adjustment.created_at, locale)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrapper>
      )}
    </div>
  );
}
