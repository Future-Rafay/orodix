import type { ReactNode } from "react";
import { BarChart3, Download } from "lucide-react";
import { useTranslations } from "next-intl";

import { ReportPrintButton } from "@/components/reports/report-print-button";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { DataTable } from "@/components/layout/data-table";
import { StatCard } from "@/components/layout/stat-card";
import { buttonVariants } from "@/components/ui/button";
import type { BusinessReportResult } from "@/features/reports/server/service";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type ReportLayoutProps = {
  locale: Locale;
  reportSlug: string;
  title: string;
  description: string;
  report: BusinessReportResult;
  searchValue?: string;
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

  if (typeof value === "string" && /(^|_)date$/.test(key) && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return formatDate(value, locale);
  }

  return value ?? "-";
}

/** Service labels are English source text; show them translated when a key exists (CSV export keeps English). */
function labelKey(label: string) {
  const [first = "", ...rest] = label.trim().split(/\s+/);
  return first.toLowerCase() + rest.map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join("");
}

export function ReportLayout({
  locale,
  reportSlug,
  title,
  description,
  report,
  searchValue,
  filters,
  exportHref,
}: ReportLayoutProps) {
  const t = useTranslations("Reports.business");
  const labels = useTranslations("Reports.labels");
  const label = (text: string) => (labels.has(labelKey(text)) ? labels(labelKey(text)) : text);
  const methodLabel = (method: string) => (t.has(`methods.${method}`) ? t(`methods.${method}`) : method);
  const cardLabel = (text: string) => {
    // The service names the top payment method card "<method> total".
    const method = /^(\w+) total$/.exec(text)?.[1];
    return method && t.has(`methods.${method}`) ? t("methodTotal", { method: methodLabel(method) }) : label(text);
  };
  const cellValue = (value: string | number | null, key: string) => {
    if (key === "status" && typeof value === "string" && t.has(`statuses.${value}`)) return t(`statuses.${value}`);
    if (key === "payment_method" && typeof value === "string") return methodLabel(value);
    return formatReportValue(value, key, locale);
  };

  return (
    <div className="report-print-surface space-y-6 print:space-y-4">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/reports"), label: t("backToReports") }}
        title={title}
        description={description}
        action={
          <>
            <a href={exportHref} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "no-print")}>
              <Download />
              {t("exportCsv")}
            </a>
            <ReportPrintButton />
          </>
        }
      />

      <div className="no-print">
        <DataTableToolbar
          placeholder={t("searchRows")}
          searchValue={searchValue}
          submitLabel={t("apply")}
          summary={t("rows", { count: report.rows.length })}
          resetHref={buildLocalePath(locale, `/reports/${reportSlug}`)}
          resetLabel={t("reset")}
          filters={filters}
        />
      </div>

      {report.cards.length > 0 ? (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {report.cards.map((card) => (
            <StatCard
              key={card.label}
              label={cardLabel(card.label)}
              value={
                typeof card.value === "number" && !countCardLabels.has(card.label)
                  ? formatCurrency(card.value, locale, "CHF")
                  : String(card.value ?? "-")
              }
            />
          ))}
        </div>
      ) : null}

      <DataTable
        data={report.rows}
        rowKey={(_, index) => `${report.key}-${index}`}
        emptyState={<EmptyState icon={<BarChart3 />} title={t("emptyTitle")} description={t("emptyDescription")} />}
        columns={report.columns.map((column, index) => ({
          key: column.key,
          header: label(column.label),
          align: column.numeric ? ("right" as const) : undefined,
          mobile: index === 0 ? ("title" as const) : undefined,
          cell: (row: (typeof report.rows)[number]) => cellValue(row[column.key], column.key),
        }))}
      />
    </div>
  );
}
