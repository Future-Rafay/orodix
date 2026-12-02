import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { getSubscriptionUsageDashboard } from "@/features/subscription/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { formatCurrency } from "@/lib/format";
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

      <div className="rounded-[24px] border border-white/70 bg-white/88 px-5 py-4 text-sm text-[var(--muted-foreground)]">
        {t(`notice.${noticeKey}`, { issued, quota })}
      </div>

      <div className="grid gap-4 xl:grid-cols-4">
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.issuedInvoices")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{issued}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.invoiceLimit")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{quota}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.users")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{snapshot.userCount}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.items")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{snapshot.itemCount}</CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.currentPlan")}</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[var(--muted-foreground)]">{t("labels.planStatus")}</span>
              <span className="font-medium">{t(`statuses.${snapshot.subscription?.status ?? "active"}`)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--muted-foreground)]">{t("labels.periodStart")}</span>
              <span className="font-medium">{snapshot.subscription?.current_period_start ?? usageMonth}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.usageSummary")}</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[var(--muted-foreground)]">{t("labels.usageMonth")}</span>
              <span className="font-medium">{usageMonth}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--muted-foreground)]">{t("labels.remainingInvoices")}</span>
              <span className="font-medium">{Math.max(quota - issued, 0)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-white/70 bg-white/88">
        <CardHeader><CardTitle>{t("branchBreakdown.title")}</CardTitle></CardHeader>
        <CardContent>
          <TableWrapper className="border-0 bg-transparent shadow-none">
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>{t("branchBreakdown.columns.branch")}</TableHeaderCell>
                  <TableHeaderCell className="numeric-cell">{t("branchBreakdown.columns.issued")}</TableHeaderCell>
                  <TableHeaderCell className="numeric-cell">{t("branchBreakdown.columns.total")}</TableHeaderCell>
                  <TableHeaderCell className="numeric-cell">{t("branchBreakdown.columns.paid")}</TableHeaderCell>
                  <TableHeaderCell className="numeric-cell">{t("branchBreakdown.columns.balance")}</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {snapshot.branches.map(({ branch, invoiceCount, total, paid, balance }) => (
                  <TableRow key={branch.id}>
                    <TableCell>{branch.name}</TableCell>
                    <TableCell className="numeric-cell">{invoiceCount}</TableCell>
                    <TableCell className="numeric-cell">{formatCurrency(total, locale, "CHF")}</TableCell>
                    <TableCell className="numeric-cell">{formatCurrency(paid, locale, "CHF")}</TableCell>
                    <TableCell className="numeric-cell">{formatCurrency(balance, locale, "CHF")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrapper>
        </CardContent>
      </Card>
    </div>
  );
}
