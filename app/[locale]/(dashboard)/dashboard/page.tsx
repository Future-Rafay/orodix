import type { Route } from "next";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { StatusBadge } from "@/components/layout/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getDashboardSummary } from "@/features/dashboard/server/repository";
import { isInvoiceOverdue } from "@/features/invoices/server/rules";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type DashboardPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function DashboardPage({ params }: DashboardPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  setRequestLocale(locale);

  const t = await getTranslations("Dashboard");
  const invoiceT = await getTranslations("Invoices.list");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const { currency, pipeline, paymentsThisMonth, lowStockCount, recentInvoices } = await getDashboardSummary(currentTenant.id);
  const money = (value: number) => formatCurrency(value, locale, currency);

  const metrics = [
    { id: "draftRevenue", value: money(pipeline.draftTotal), hint: t("metrics.draftRevenue.hint", { count: pipeline.draftCount }), tone: "default" },
    { id: "paymentsReceived", value: money(paymentsThisMonth), hint: t("metrics.paymentsReceived.hint"), tone: "default" },
    {
      id: "openInvoices",
      value: formatNumber(pipeline.openCount, locale),
      hint: t("metrics.openInvoices.hint", { count: pipeline.overdueCount }),
      tone: pipeline.overdueCount > 0 ? "warning" : "default",
    },
    {
      id: "inventoryAlerts",
      value: formatNumber(lowStockCount, locale),
      hint: t("metrics.inventoryAlerts.hint"),
      tone: lowStockCount > 0 ? "danger" : "default",
    },
  ] satisfies Array<{ id: string; value: string; hint: string; tone: "default" | "warning" | "danger" }>;

  const stages = [
    { id: "drafts", count: pipeline.draftCount, amount: pipeline.draftTotal },
    { id: "awaiting", count: pipeline.awaitingCount, amount: pipeline.awaitingBalance },
    { id: "overdue", count: pipeline.overdueCount, amount: pipeline.overdueBalance },
  ] as const;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <Link href={buildLocalePath(locale, "/sales/invoices/new") as Route} className={buttonVariants()}>
            {t("recentInvoices.create")}
          </Link>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <StatCard
            key={metric.id}
            label={t(`metrics.${metric.id}.label`)}
            value={metric.value}
            hint={metric.hint}
            tone={metric.tone}
          />
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t("pipeline.title")}</CardTitle>
            <CardDescription>{t("pipeline.description")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            {stages.map((stage) => (
              <div key={stage.id} className="rounded-md bg-muted/60 p-4">
                <div className="text-sm text-muted-foreground">{t(`pipeline.${stage.id}`)}</div>
                <div className="mt-1.5 text-2xl font-semibold tabular-nums">{formatNumber(stage.count, locale)}</div>
                <div
                  className={
                    stage.id === "overdue" && stage.count > 0 ? "mt-1 text-sm text-warning tabular-nums" : "mt-1 text-sm text-muted-foreground tabular-nums"
                  }
                >
                  {money(stage.amount)}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {recentInvoices.length === 0 ? (
          <EmptyState
            title={t("recentInvoices.emptyTitle")}
            description={t("recentInvoices.emptyDescription")}
            action={
              <Link href={buildLocalePath(locale, "/sales/invoices/new") as Route} className={buttonVariants()}>
                {t("recentInvoices.create")}
              </Link>
            }
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>{t("recentInvoices.title")}</CardTitle>
              <CardDescription>{t("recentInvoices.description")}</CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border py-0">
              {recentInvoices.map((invoice) => {
                const overdue = isInvoiceOverdue({ status: invoice.status, balanceAmount: invoice.balanceAmount, dueDate: invoice.dueDate });
                const tone = invoice.status === "paid" ? "paid" : invoice.status === "draft" ? "draft" : overdue ? "overdue" : "issued";
                const statusKey = overdue ? "overdue" : invoice.status;
                return (
                  <div key={invoice.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-5">
                    <div className="min-w-0">
                      <Link
                        href={buildLocalePath(locale, `/sales/invoices/${invoice.id}`) as Route}
                        className="text-sm font-medium hover:underline"
                      >
                        {invoice.documentNumber || invoiceT("draftNumber")}
                      </Link>
                      <p className="mt-0.5 truncate text-sm text-muted-foreground">
                        {invoice.customerName ?? "-"} · {formatDate(invoice.createdAt, locale)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-sm font-medium tabular-nums">{money(invoice.totalAmount)}</span>
                      <StatusBadge
                        status={tone}
                        label={invoiceT.has(`statuses.${statusKey}`) ? invoiceT(`statuses.${statusKey}`) : statusKey}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}
