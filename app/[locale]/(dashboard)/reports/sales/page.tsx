import { getTranslations } from "next-intl/server";

import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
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
      <PageHeader title={t("title")} description={t("description")} />

      <div className="grid gap-4 xl:grid-cols-4">
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.invoices")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{invoiceCount}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.grossTotal")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{formatCurrency(grossTotal, locale, "CHF")}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.paidTotal")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{formatCurrency(paidTotal, locale, "CHF")}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.outstanding")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{formatCurrency(outstandingTotal, locale, "CHF")}</CardContent>
        </Card>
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
            <Input name="dateFrom" type="date" defaultValue={dateFrom ?? ""} />
            <Input name="dateTo" type="date" defaultValue={dateTo ?? ""} />
          </>
        }
      />

      {rows.length === 0 ? (
        <EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />
      ) : (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{t("columns.branch")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.invoices")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.paid")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.overdue")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.gross")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.collected")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.outstanding")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.branch_id}>
                  <TableCell>{row.branch_name}</TableCell>
                  <TableCell className="numeric-cell">{row.invoice_count}</TableCell>
                  <TableCell className="numeric-cell">{row.paid_count}</TableCell>
                  <TableCell className="numeric-cell">{row.overdue_count}</TableCell>
                  <TableCell className="numeric-cell">{formatCurrency(row.gross_total, locale, "CHF")}</TableCell>
                  <TableCell className="numeric-cell">{formatCurrency(row.paid_total, locale, "CHF")}</TableCell>
                  <TableCell className="numeric-cell">{formatCurrency(row.outstanding_total, locale, "CHF")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrapper>
      )}
    </div>
  );
}
