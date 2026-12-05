import { getTranslations } from "next-intl/server";

import { StatCard } from "@/components/layout/stat-card";
import { DataTable } from "@/components/layout/data-table";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSubscriptionUsageDashboard } from "@/features/subscription/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { formatCurrency, formatDate } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type SubscriptionUsagePageProps = {
  params: Promise<{ locale: string }>;
};

export default async function SubscriptionUsagePage({ params }: SubscriptionUsagePageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("SubscriptionUsage");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const usageMonth = `${new Date().toISOString().slice(0, 7)}-01`;
  const snapshot = await getSubscriptionUsageDashboard({
    tenantId: currentTenant.id,
    usageMonth,
  });
  const quota = Number(snapshot.subscription?.monthly_invoice_quota ?? 0);
  const issued = Number(snapshot.usage?.invoices_issued ?? 0);
  const ratio = quota > 0 ? issued / quota : 0;

  let tone: "active" | "warning" | "error" = "active";
  let noticeKey: "healthy" | "warning" | "limit" = "healthy";
  if (ratio >= 1) {
    tone = "error";
    noticeKey = "limit";
  } else if (ratio >= 0.8) {
    tone = "warning";
    noticeKey = "warning";
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={<StatusBadge status={tone} label={t(`statuses.${snapshot.subscription?.status ?? "active"}`)} />}
      />

      <div className="rounded-lg border border-border bg-card px-5 py-4 text-sm text-muted-foreground">
        {t(`notice.${noticeKey}`, { issued, quota })}
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label={t("cards.issuedInvoices")} value={issued} />
        <StatCard label={t("cards.invoiceLimit")} value={quota} />
        <StatCard label={t("cards.users")} value={snapshot.userCount} />
        <StatCard label={t("cards.items")} value={snapshot.itemCount} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{t("cards.currentPlan")}</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("labels.planStatus")}</span>
              <span className="font-medium">{t(`statuses.${snapshot.subscription?.status ?? "active"}`)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("labels.periodStart")}</span>
              <span className="font-medium">{formatDate(snapshot.subscription?.current_period_start ?? usageMonth, locale)}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{t("cards.usageSummary")}</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("labels.usageMonth")}</span>
              <span className="font-medium">{new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date(usageMonth))}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("labels.remainingInvoices")}</span>
              <span className="font-medium">{Math.max(quota - issued, 0)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-semibold">{t("branchBreakdown.title")}</h2>
        <DataTable
          data={snapshot.branches}
          rowKey={(row) => row.branch.id}
          columns={[
            { key: "branch", header: t("branchBreakdown.columns.branch"), mobile: "title", cell: (row) => row.branch.name },
            { key: "issued", header: t("branchBreakdown.columns.issued"), align: "right", cell: (row) => row.invoiceCount },
            { key: "total", header: t("branchBreakdown.columns.total"), align: "right", cell: (row) => formatCurrency(row.total, locale, "CHF") },
            { key: "paid", header: t("branchBreakdown.columns.paid"), align: "right", cell: (row) => formatCurrency(row.paid, locale, "CHF") },
            { key: "balance", header: t("branchBreakdown.columns.balance"), align: "right", cell: (row) => formatCurrency(row.balance, locale, "CHF") },
          ]}
        />
      </section>
    </div>
  );
}
