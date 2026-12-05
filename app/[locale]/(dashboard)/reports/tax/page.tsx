import { getTranslations } from "next-intl/server";

import { StatCard } from "@/components/layout/stat-card";
import { DataTable } from "@/components/layout/data-table";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { ReportPrintButton } from "@/components/reports/report-print-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { getInventoryLookups, getTaxReport } from "@/features/inventory/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type TaxReportsPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ branch?: string; dateFrom?: string; dateTo?: string }>;
};

export default async function TaxReportsPage({ params, searchParams }: TaxReportsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { branch, dateFrom, dateTo } = (await searchParams) ?? {};
  const t = await getTranslations("Reports.tax");
  const reportT = await getTranslations("Reports.business");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const [lookups, rows] = await Promise.all([
    getInventoryLookups(currentTenant.id),
    getTaxReport({
      tenantId: currentTenant.id,
      branchId: branch,
      dateFrom,
      dateTo,
    }),
  ]);

  const taxableBase = rows.reduce((sum, row) => sum + Number(row.taxable_base ?? 0), 0);
  const taxAmount = rows.reduce((sum, row) => sum + Number(row.tax_amount ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/reports"), label: reportT("backToReports") }}
        title={t("title")}
        description={t("description")}
        action={<ReportPrintButton />}
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <StatCard label={t("cards.taxProfiles")} value={rows.length} />
        <StatCard label={t("cards.taxableBase")} value={formatCurrency(taxableBase, locale, "CHF")} />
        <StatCard label={t("cards.taxAmount")} value={formatCurrency(taxAmount, locale, "CHF")} />
      </div>

      <DataTableToolbar
        placeholder={t("filters.searchPlaceholder")}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: rows.length })}
        resetHref={buildLocalePath(locale, "/reports/tax")}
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
        rowKey={(row) => row.tax_profile_id}
        emptyState={<EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />}
        columns={[
          { key: "taxProfile", header: t("columns.taxProfile"), mobile: "title", cell: (row) => row.tax_profile_name },
          { key: "rate", header: t("columns.rate"), align: "right", cell: (row) => `${row.tax_rate}%` },
          { key: "taxableBase", header: t("columns.taxableBase"), align: "right", cell: (row) => formatCurrency(row.taxable_base, locale, "CHF") },
          { key: "taxAmount", header: t("columns.taxAmount"), align: "right", cell: (row) => formatCurrency(row.tax_amount, locale, "CHF") },
          { key: "invoices", header: t("columns.invoices"), align: "right", cell: (row) => row.invoice_count },
        ]}
      />
    </div>
  );
}
