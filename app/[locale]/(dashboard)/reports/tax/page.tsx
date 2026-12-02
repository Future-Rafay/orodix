import { getTranslations } from "next-intl/server";

import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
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
      <PageHeader title={t("title")} description={t("description")} />

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.taxProfiles")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{rows.length}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.taxableBase")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{formatCurrency(taxableBase, locale, "CHF")}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.taxAmount")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{formatCurrency(taxAmount, locale, "CHF")}</CardContent>
        </Card>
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
                <TableHeaderCell>{t("columns.taxProfile")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.rate")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.taxableBase")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.taxAmount")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.invoices")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.tax_profile_id}>
                  <TableCell>{row.tax_profile_name}</TableCell>
                  <TableCell className="numeric-cell">{row.tax_rate}%</TableCell>
                  <TableCell className="numeric-cell">{formatCurrency(row.taxable_base, locale, "CHF")}</TableCell>
                  <TableCell className="numeric-cell">{formatCurrency(row.tax_amount, locale, "CHF")}</TableCell>
                  <TableCell className="numeric-cell">{row.invoice_count}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrapper>
      )}
    </div>
  );
}
