import { ReactNode } from "react";

import { ReportPrintButton } from "@/components/reports/report-print-button";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableWrapper,
} from "@/components/ui/table";
import type { BusinessReportResult } from "@/features/reports/server/service";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency } from "@/lib/format";
import type { Locale } from "@/lib/i18n";

type ReportLayoutProps = {
  locale: Locale;
  reportSlug: string;
  title: string;
  description: string;
  report: BusinessReportResult;
  searchValue?: string;
  resetLabel?: string;
  filters: ReactNode;
  exportHref: string;
};

const countCardLabels = new Set([
  "Invoices",
  "Invoice count",
  "Documents",
  "Sales documents",
  "Days",
  "Months",
  "Customers",
  "Items",
  "Payments",
  "Overdue invoices",
  "Unpaid invoices",
  "Tax profiles",
  "Methods",
]);

function formatReportValue(
  value: string | number | null,
  key: string,
  locale: Locale,
) {
  if (
    typeof value === "number" &&
    /amount|sales|tax|base|balance|paid|total|gross|unpaid|outstanding|received/i.test(
      key,
    )
  ) {
    return formatCurrency(value, locale, "CHF");
  }

  return value ?? "-";
}

export function ReportLayout({
  locale,
  reportSlug,
  title,
  description,
  report,
  searchValue,
  resetLabel = "Reset",
  filters,
  exportHref,
}: ReportLayoutProps) {
  return (
    <div className="report-print-surface space-y-6 print:space-y-4">
      <PageHeader
        title={title}
        description={description}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={exportHref}
              className="no-print inline-flex h-9 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm font-medium"
            >
              Export CSV
            </a>
            <ReportPrintButton />
          </div>
        }
      />

      <DataTableToolbar
        placeholder="Search report rows"
        searchValue={searchValue}
        submitLabel="Apply filters"
        summary={`${report.rows.length} rows`}
        resetHref={buildLocalePath(locale, `/reports/${reportSlug}`)}
        resetLabel={resetLabel}
        filters={filters}
      />

      <div className="grid gap-4 xl:grid-cols-4">
        {report.cards.map((card) => (
          <Card key={card.label} className="border-white/70 bg-white/88">
            <CardHeader>
              <CardTitle>{card.label}</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">
              {typeof card.value === "number" &&
              !countCardLabels.has(card.label)
                ? formatCurrency(card.value, locale, "CHF")
                : card.value}
            </CardContent>
          </Card>
        ))}
      </div>

      {report.rows.length === 0 ? (
        <EmptyState
          title="No report rows"
          description="Adjust the filters and try again."
        />
      ) : (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                {report.columns.map((column) => (
                  <TableHeaderCell
                    key={column.key}
                    className={column.numeric ? "numeric-cell" : undefined}
                  >
                    {column.label}
                  </TableHeaderCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {report.rows.map((row, index) => (
                <TableRow key={`${report.key}-${index}`}>
                  {report.columns.map((column) => (
                    <TableCell
                      key={column.key}
                      className={column.numeric ? "numeric-cell" : undefined}
                    >
                      {formatReportValue(row[column.key], column.key, locale)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrapper>
      )}
    </div>
  );
}
