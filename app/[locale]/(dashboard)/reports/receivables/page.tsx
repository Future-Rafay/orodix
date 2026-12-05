import { getTranslations } from "next-intl/server";

import { StatCard } from "@/components/layout/stat-card";
import { DataTable } from "@/components/layout/data-table";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { ReportPrintButton } from "@/components/reports/report-print-button";
import { StatusBadge } from "@/components/layout/status-badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { getInventoryLookups, getReceivablesReport } from "@/features/inventory/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency, formatDate } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type ReceivablesReportsPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ branch?: string; dateFrom?: string; dateTo?: string }>;
};

export default async function ReceivablesReportsPage({ params, searchParams }: ReceivablesReportsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { branch, dateFrom, dateTo } = (await searchParams) ?? {};
  const t = await getTranslations("Reports.receivables");
  const reportT = await getTranslations("Reports.business");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const [lookups, rows] = await Promise.all([
    getInventoryLookups(currentTenant.id),
    getReceivablesReport({
      tenantId: currentTenant.id,
      branchId: branch,
      dateFrom,
      dateTo,
    }),
  ]);

  const openCount = rows.length;
  const overdueCount = rows.filter((row) => row.days_overdue > 0).length;
  const openBalance = rows.reduce((sum, row) => sum + Number(row.balance_amount ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/reports"), label: reportT("backToReports") }}
        title={t("title")}
        description={t("description")}
        action={<ReportPrintButton />}
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <StatCard label={t("cards.openInvoices")} value={openCount} />
        <StatCard label={t("cards.overdueInvoices")} value={overdueCount} />
        <StatCard label={t("cards.balance")} value={formatCurrency(openBalance, locale, "CHF")} />
      </div>

      <DataTableToolbar
        placeholder={t("filters.searchPlaceholder")}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: rows.length })}
        resetHref={buildLocalePath(locale, "/reports/receivables")}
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
        rowKey={(row) => row.invoice_id}
        emptyState={<EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />}
        columns={[
          { key: "invoice", header: t("columns.invoice"), mobile: "title", cell: (row) => row.document_number },
          { key: "customer", header: t("columns.customer"), cell: (row) => row.customer_name },
          { key: "branch", header: t("columns.branch"), cell: (row) => row.branch_name },
          { key: "dueDate", header: t("columns.dueDate"), className: "whitespace-nowrap", cell: (row) => formatDate(row.due_date, locale) },
          {
            key: "status",
            header: t("columns.status"),
            mobile: "badge",
            cell: (row) => <StatusBadge status={row.status === "overdue" ? "overdue" : "issued"} label={row.status === "overdue" ? t("statuses.overdue") : t("statuses.open")} />,
          },
          { key: "balance", header: t("columns.balance"), align: "right", cell: (row) => formatCurrency(row.balance_amount, locale, "CHF") },
          { key: "daysOverdue", header: t("columns.daysOverdue"), align: "right", cell: (row) => row.days_overdue },
        ]}
      />
    </div>
  );
}
