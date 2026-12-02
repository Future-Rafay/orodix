import { getTranslations } from "next-intl/server";

import { ContextHelpLink } from "@/components/help/context-help-link";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { getInventoryLookups, getStockOnHand } from "@/features/inventory/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatDate } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type StockOverviewPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; branch?: string }>;
};

function getItemLabel(row: { item_name: Record<string, string> | null; sku: string }, locale: Locale) {
  return row.item_name?.[locale] || row.item_name?.en || row.item_name?.de || row.item_name?.fr || row.sku;
}

export default async function StockOverviewPage({ params, searchParams }: StockOverviewPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { q, branch } = (await searchParams) ?? {};
  const t = await getTranslations("Inventory.stock");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const [lookups, rows] = await Promise.all([
    getInventoryLookups(currentTenant.id),
    getStockOnHand({
      tenantId: currentTenant.id,
      branchId: branch,
      search: q,
    }),
  ]);

  const totalQuantity = rows.reduce((sum, row) => sum + Number(row.quantity_on_hand ?? 0), 0);
  const lowStockCount = rows.filter(
    (row) => Number(row.reorder_level ?? 0) > 0 && Number(row.quantity_on_hand ?? 0) <= Number(row.reorder_level ?? 0),
  ).length;
  const locationCount = new Set(rows.map((row) => row.location_id ?? `${row.branch_id}-unassigned`)).size;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ContextHelpLink locale={locale} articleSlug="inventory-stock-movements" />
            <span className="rounded-full border bg-[var(--muted)] px-3 py-2 text-sm text-[var(--muted-foreground)]">
              {t("summary", { count: rows.length })}
            </span>
          </div>
        }
      />

      <div className="grid gap-4 xl:grid-cols-4">
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.rows")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{rows.length}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.quantity")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{totalQuantity}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.lowStock")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{lowStockCount}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.locations")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{locationCount}</CardContent>
        </Card>
      </div>

      <DataTableToolbar
        placeholder={t("searchPlaceholder")}
        searchValue={q}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: rows.length })}
        resetHref={buildLocalePath(locale, "/inventory/stock-overview")}
        resetLabel={t("filters.reset")}
        filters={
          <Select name="branch" defaultValue={branch ?? ""}>
            <option value="">{t("filters.allBranches")}</option>
            {lookups.branches.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </Select>
        }
      />

      {rows.length === 0 ? (
        <EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />
      ) : (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{t("columns.item")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.branch")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.location")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.quantity")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.reorderLevel")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.status")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.lastMovement")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => {
                const lowStock = Number(row.reorder_level ?? 0) > 0 && Number(row.quantity_on_hand ?? 0) <= Number(row.reorder_level ?? 0);

                return (
                  <TableRow key={`${row.item_id}-${row.location_id ?? "none"}-${row.branch_id}`}>
                    <TableCell>
                      <div className="font-medium">{getItemLabel(row, locale)}</div>
                      <div className="text-sm text-[var(--muted-foreground)]">{row.sku}</div>
                    </TableCell>
                    <TableCell>{row.branch_name}</TableCell>
                    <TableCell>{row.location_name}</TableCell>
                    <TableCell className="numeric-cell">{Number(row.quantity_on_hand ?? 0)}</TableCell>
                    <TableCell className="numeric-cell">{Number(row.reorder_level ?? 0)}</TableCell>
                    <TableCell>
                      <StatusBadge
                        status={lowStock ? "low-stock" : "active"}
                        label={lowStock ? t("statuses.lowStock") : t("statuses.inStock")}
                      />
                    </TableCell>
                    <TableCell>{row.last_movement_at ? formatDate(row.last_movement_at, locale) : "-"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableWrapper>
      )}
    </div>
  );
}
