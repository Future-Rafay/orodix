import { getTranslations } from "next-intl/server";
import { Boxes } from "lucide-react";

import { ContextHelpLink } from "@/components/help/context-help-link";
import { DataTable } from "@/components/layout/data-table";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { StatusBadge } from "@/components/layout/status-badge";
import { Select } from "@/components/ui/select";
import { getInventoryLookups, getStockOnHand } from "@/features/inventory/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatDate, formatNumber } from "@/lib/format";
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
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label={t("cards.rows")} value={formatNumber(rows.length, locale)} />
        <StatCard label={t("cards.quantity")} value={formatNumber(totalQuantity, locale)} />
        <StatCard label={t("cards.lowStock")} value={formatNumber(lowStockCount, locale)} tone={lowStockCount > 0 ? "warning" : "default"} />
        <StatCard label={t("cards.locations")} value={formatNumber(locationCount, locale)} />
      </div>

      <DataTableToolbar
        placeholder={t("searchPlaceholder")}
        searchValue={q}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: rows.length })}
        resetHref={q || branch ? buildLocalePath(locale, "/inventory/stock-overview") : undefined}
        resetLabel={q || branch ? t("filters.reset") : undefined}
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

      <DataTable
        data={rows}
        rowKey={(row) => `${row.item_id}-${row.location_id ?? "none"}-${row.branch_id}`}
        emptyState={<EmptyState icon={<Boxes />} title={t("emptyTitle")} description={t("emptyDescription")} />}
        columns={[
          {
            key: "item",
            header: t("columns.item"),
            mobile: "title",
            cell: (row) => (
              <div className="min-w-0">
                <div className="font-medium">{getItemLabel(row, locale)}</div>
                <div className="text-sm font-normal text-muted-foreground">{row.sku}</div>
              </div>
            ),
          },
          { key: "branch", header: t("columns.branch"), cell: (row) => row.branch_name ?? "-" },
          { key: "location", header: t("columns.location"), cell: (row) => row.location_name ?? "-" },
          { key: "quantity", header: t("columns.quantity"), align: "right", cell: (row) => formatNumber(Number(row.quantity_on_hand ?? 0), locale) },
          { key: "reorderLevel", header: t("columns.reorderLevel"), align: "right", className: "hidden xl:table-cell", cell: (row) => formatNumber(Number(row.reorder_level ?? 0), locale) },
          {
            key: "status",
            header: t("columns.status"),
            mobile: "badge",
            cell: (row) => {
              const lowStock = Number(row.reorder_level ?? 0) > 0 && Number(row.quantity_on_hand ?? 0) <= Number(row.reorder_level ?? 0);
              return <StatusBadge status={lowStock ? "low-stock" : "active"} label={lowStock ? t("statuses.lowStock") : t("statuses.inStock")} />;
            },
          },
          {
            key: "lastMovement",
            header: t("columns.lastMovement"),
            className: "hidden lg:table-cell whitespace-nowrap",
            mobile: "hidden",
            cell: (row) => (row.last_movement_at ? formatDate(row.last_movement_at, locale) : "-"),
          },
        ]}
      />
    </div>
  );
}
