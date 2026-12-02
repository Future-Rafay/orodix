import { getTranslations, setRequestLocale } from "next-intl/server";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { formatCurrency, formatNumber } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type DashboardPageProps = {
  params: Promise<{ locale: string }>;
};

const dashboardMetrics = [
  {
    id: "draftRevenue",
    value: 84250,
    status: "Review queue",
  },
  {
    id: "paymentsReceived",
    value: 39110,
    status: "This week",
  },
  {
    id: "openInvoices",
    value: 28,
    status: "Need follow-up",
  },
  {
    id: "inventoryAlerts",
    value: 7,
    status: "Reorder soon",
  },
] as const;

const activity = [
  {
    title: "Zurich branch completed daily reconciliation",
    time: "16:45",
    tag: "Payments",
  },
  {
    title: "Three invoices are ready for issue approval",
    time: "15:20",
    tag: "Sales",
  },
  {
    title: "New catalog category configured for accessories",
    time: "13:05",
    tag: "Catalog",
  },
] as const;

export default async function DashboardPage({ params }: DashboardPageProps) {
  const locale = (await params)?.locale ?? "en";

  if (isLocale(locale)) {
    setRequestLocale(locale);
  }

  const activeLocale = (isLocale(locale) ? locale : "en") as Locale;
  const t = await getTranslations("Dashboard");

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <Badge variant="soft" className="px-3 py-1.5">
            {t("status")}
          </Badge>
        }
      />

      <section className="grid gap-4 xl:grid-cols-4 md:grid-cols-2">
        {dashboardMetrics.map((metric) => (
          <Card key={metric.id} className="border-white/70 bg-white/88">
            <CardHeader className="pb-3">
              <CardDescription>{t(`metrics.${metric.id}.label`)}</CardDescription>
              <CardTitle className="text-3xl font-semibold tracking-tight">
                {metric.id === "openInvoices" || metric.id === "inventoryAlerts"
                  ? formatNumber(metric.value, activeLocale)
                  : formatCurrency(metric.value, activeLocale, "CHF")}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-sm text-[var(--muted-foreground)]">
              {metric.status}
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("pipeline.title")}</CardTitle>
            <CardDescription>{t("pipeline.description")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            <div className="rounded-2xl border bg-[var(--muted)] p-4">
              <div className="text-sm text-[var(--muted-foreground)]">{t("pipeline.drafts")}</div>
              <div className="mt-2 text-2xl font-semibold">14</div>
              <div className="mt-3 text-sm text-[var(--muted-foreground)]">
                {formatCurrency(19750, activeLocale, "CHF")}
              </div>
            </div>
            <div className="rounded-2xl border bg-[var(--muted)] p-4">
              <div className="text-sm text-[var(--muted-foreground)]">{t("pipeline.awaiting")}</div>
              <div className="mt-2 text-2xl font-semibold">9</div>
              <div className="mt-3 text-sm text-[var(--muted-foreground)]">
                {formatCurrency(12400, activeLocale, "CHF")}
              </div>
            </div>
            <div className="rounded-2xl border bg-[var(--muted)] p-4">
              <div className="text-sm text-[var(--muted-foreground)]">{t("pipeline.overdue")}</div>
              <div className="mt-2 text-2xl font-semibold">5</div>
              <div className="mt-3 text-sm text-[var(--muted-foreground)]">
                {formatCurrency(6410, activeLocale, "CHF")}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("activity.title")}</CardTitle>
            <CardDescription>{t("activity.description")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {activity.map((item) => (
              <div key={item.title} className="flex items-start gap-3">
                <div className="mt-1 size-2 rounded-full bg-[var(--primary)]" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium">{item.title}</p>
                    <span className="font-mono text-xs text-[var(--muted-foreground)]">
                      {item.time}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[var(--muted-foreground)]">{item.tag}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
