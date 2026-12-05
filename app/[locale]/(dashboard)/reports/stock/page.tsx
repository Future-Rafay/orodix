import { getTranslations } from "next-intl/server";

import { StatCard } from "@/components/layout/stat-card";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { DataTable } from "@/components/layout/data-table";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { ReportPrintButton } from "@/components/reports/report-print-button";
import { StatusBadge } from "@/components/layout/status-badge";
import { Select } from "@/components/ui/select";
import { getInventoryLookups, getStockOnHand } from "@/features/inventory/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type StockReportsPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; branch?: string }>;
};

function getItemLabel(row: { item_name: Record<string, string> | null; sku: string }, locale: Locale) {
  return row.item_name?.[locale] || row.item_name?.en || row.item_name?.de || row.item_name?.fr || row.sku;
}

export default async function StockReportsPage({ params, searchParams }: StockReportsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { q, branch } = (await searchParams) ?? {};
  const t = await getTranslations("Reports.stock");
  const reportT = await getTranslations("Reports.business");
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

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/reports"), label: reportT("backToReports") }}
        title={t("title")}
        description={t("description")}
        action={<ReportPrintButton />}
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <StatCard label={t("cards.positions")} value={rows.length} />
        <StatCard label={t("cards.quantity")} value={totalQuantity} />
        <StatCard label={t("cards.lowStock")} value={lowStockCount} />
      </div>

      <DataTableToolbar
        placeholder={t("searchPlaceholder")}
        searchValue={q}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: rows.length })}
        resetHref={buildLocalePath(locale, "/reports/stock")}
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

      <DataTable
        data={rows}
        rowKey={(row) => `${row.item_id}-${row.branch_id}-${row.location_id ?? "none"}`}
        emptyState={<EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />}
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
          { key: "branch", header: t("columns.branch"), cell: (row) => row.branch_name },
          { key: "location", header: t("columns.location"), cell: (row) => row.location_name },
          { key: "quantity", header: t("columns.quantity"), align: "right", cell: (row) => Number(row.quantity_on_hand ?? 0) },
          { key: "reorderLevel", header: t("columns.reorderLevel"), align: "right", cell: (row) => Number(row.reorder_level ?? 0) },
          {
            key: "status",
            header: t("columns.status"),
            mobile: "badge",
            cell: (row) => {
              const lowStock = Number(row.reorder_level ?? 0) > 0 && Number(row.quantity_on_hand ?? 0) <= Number(row.reorder_level ?? 0);
              return <StatusBadge status={lowStock ? "low-stock" : "active"} label={lowStock ? t("statuses.lowStock") : t("statuses.healthy")} />;
            },
          },
        ]}
      />
    </div>
  );
}
