import { getTranslations } from "next-intl/server";

import { StatCard } from "@/components/layout/stat-card";
import { DataTable } from "@/components/layout/data-table";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { ReportPrintButton } from "@/components/reports/report-print-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { getInventoryLookups, getSalesReport } from "@/features/inventory/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type SalesReportsPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ branch?: string; dateFrom?: string; dateTo?: string }>;
};

export default async function SalesReportsPage({ params, searchParams }: SalesReportsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { branch, dateFrom, dateTo } = (await searchParams) ?? {};
  const t = await getTranslations("Reports.sales");
  const reportT = await getTranslations("Reports.business");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const [lookups, rows] = await Promise.all([
    getInventoryLookups(currentTenant.id),
    getSalesReport({
      tenantId: currentTenant.id,
      branchId: branch,
      dateFrom,
      dateTo,
    }),
  ]);

  const invoiceCount = rows.reduce((sum, row) => sum + Number(row.invoice_count ?? 0), 0);
  const grossTotal = rows.reduce((sum, row) => sum + Number(row.gross_total ?? 0), 0);
  const paidTotal = rows.reduce((sum, row) => sum + Number(row.paid_total ?? 0), 0);
  const outstandingTotal = rows.reduce((sum, row) => sum + Number(row.outstanding_total ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/reports"), label: reportT("backToReports") }}
        title={t("title")}
        description={t("description")}
        action={<ReportPrintButton />}
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label={t("cards.invoices")} value={invoiceCount} />
        <StatCard label={t("cards.grossTotal")} value={formatCurrency(grossTotal, locale, "CHF")} />
        <StatCard label={t("cards.paidTotal")} value={formatCurrency(paidTotal, locale, "CHF")} />
        <StatCard label={t("cards.outstanding")} value={formatCurrency(outstandingTotal, locale, "CHF")} />
      </div>

      <DataTableToolbar
        placeholder={t("filters.searchPlaceholder")}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: rows.length })}
        resetHref={buildLocalePath(locale, "/reports/sales")}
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
            <Input name="dateFrom" type="date" aria-label={reportT("filters.dateFrom")} defaultValue={dateFrom ?? ""} />
            <Input name="dateTo" type="date" aria-label={reportT("filters.dateTo")} defaultValue={dateTo ?? ""} />
          </>
        }
      />

      <DataTable
        data={rows}
        rowKey={(row) => row.branch_id}
        emptyState={<EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />}
        columns={[
          { key: "branch", header: t("columns.branch"), mobile: "title", cell: (row) => row.branch_name },
          { key: "invoices", header: t("columns.invoices"), align: "right", cell: (row) => row.invoice_count },
          { key: "paid", header: t("columns.paid"), align: "right", cell: (row) => row.paid_count },
          { key: "overdue", header: t("columns.overdue"), align: "right", cell: (row) => row.overdue_count },
          { key: "gross", header: t("columns.gross"), align: "right", cell: (row) => formatCurrency(row.gross_total, locale, "CHF") },
          { key: "collected", header: t("columns.collected"), align: "right", cell: (row) => formatCurrency(row.paid_total, locale, "CHF") },
          { key: "outstanding", header: t("columns.outstanding"), align: "right", cell: (row) => formatCurrency(row.outstanding_total, locale, "CHF") },
        ]}
      />
    </div>
  );
}
