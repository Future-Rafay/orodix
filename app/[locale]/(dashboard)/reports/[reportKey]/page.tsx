import { notFound } from "next/navigation";

import { getInvoiceLookups } from "@/features/invoices/server/repository";
import { ReportFilters } from "@/features/reports/components/report-filters";
import { ReportLayout } from "@/features/reports/components/report-layout";
import {
  businessReportKeys,
  reportContent,
  reportRouteAliases,
  type BusinessReportKey,
} from "@/features/reports/content";
import {
  buildBusinessReportExportParams,
  getBusinessReport,
  parseBusinessReportFilters,
} from "@/features/reports/server/service";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type BusinessReportPageProps = {
  params: Promise<{ locale: string; reportKey: string }>;
  searchParams: Promise<{
    branch?: string;
    date?: string;
    dateFrom?: string;
    dateTo?: string;
    q?: string;
    channel?: string;
    customer?: string;
    customerGroup?: string;
    category?: string;
    status?: string;
    paymentMethod?: string;
    month?: string;
    year?: string;
    overdueOnly?: string;
  }>;
};

export default async function BusinessReportPage({
  params,
  searchParams,
}: BusinessReportPageProps) {
  const { locale: localeParam = "en", reportKey } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const resolvedKey = reportRouteAliases[reportKey];
  if (!resolvedKey || !businessReportKeys.includes(resolvedKey)) {
    notFound();
  }

  const key = resolvedKey as BusinessReportKey;
  const rawFilters = await searchParams;
  const filters = parseBusinessReportFilters(rawFilters);
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const [lookups, report] = await Promise.all([
    getInvoiceLookups(currentTenant.id),
    getBusinessReport({
      tenantId: currentTenant.id,
      locale,
      key,
      filters,
    }),
  ]);

  const content = reportContent[locale][key];
  const exportParams = buildBusinessReportExportParams(filters);
  const exportHref = `${buildLocalePath(locale, `/reports/${reportKey}/export`)}${exportParams ? `?${exportParams}` : ""}`;

  return (
    <ReportLayout
      locale={locale}
      reportSlug={reportKey}
      title={content.title}
      description={content.description}
      report={report}
      searchValue={filters.q}
      exportHref={exportHref}
      filters={
        <ReportFilters reportKey={key} filters={filters} lookups={lookups} />
      }
    />
  );
}
