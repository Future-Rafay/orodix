import { getTranslations } from "next-intl/server";

import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { getInventoryLookups, getReceivablesReport } from "@/features/inventory/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency } from "@/lib/format";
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
      <PageHeader title={t("title")} description={t("description")} />

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.openInvoices")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{openCount}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.overdueInvoices")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{overdueCount}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.balance")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{formatCurrency(openBalance, locale, "CHF")}</CardContent>
        </Card>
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
                <TableHeaderCell>{t("columns.invoice")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.customer")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.branch")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.dueDate")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.status")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.balance")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.daysOverdue")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.invoice_id}>
                  <TableCell>{row.document_number}</TableCell>
                  <TableCell>{row.customer_name}</TableCell>
                  <TableCell>{row.branch_name}</TableCell>
                  <TableCell>{row.due_date}</TableCell>
                  <TableCell>
                    <StatusBadge
                      status={row.status === "overdue" ? "overdue" : "issued"}
                      label={row.status === "overdue" ? t("statuses.overdue") : t("statuses.open")}
                    />
                  </TableCell>
                  <TableCell className="numeric-cell">{formatCurrency(row.balance_amount, locale, "CHF")}</TableCell>
                  <TableCell className="numeric-cell">{row.days_overdue}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrapper>
      )}
    </div>
  );
}
