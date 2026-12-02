import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSubscriptionSnapshot } from "@/features/invoices/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type SubscriptionPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function SubscriptionPage({ params }: SubscriptionPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Sales.subscription");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const snapshot = await getSubscriptionSnapshot(currentTenant.id);
  const quota = Number(snapshot.subscription?.monthly_invoice_quota ?? 0);
  const issued = Number(snapshot.usage?.invoices_issued ?? 0);
  const ratio = quota > 0 ? issued / quota : 0;

  let noticeKey: "quota100" | "quota90" | "quota80" | null = null;
  if (ratio >= 1) {
    noticeKey = "quota100";
  } else if (ratio >= 0.9) {
    noticeKey = "quota90";
  } else if (ratio >= 0.8) {
    noticeKey = "quota80";
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      {noticeKey ? (
        <div className="rounded-[24px] border border-[var(--warning-soft)] bg-[var(--warning-soft)] px-5 py-4 text-sm text-[var(--foreground)]">
          {t(`notices.${noticeKey}`, { issued, quota })}
        </div>
      ) : null}
      <div className="grid gap-4 xl:grid-cols-4">
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.plan")}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{t(`plans.${snapshot.subscription?.status ?? "active"}`)}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.invoiceUsage")}</CardTitle></CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-semibold">{issued} / {quota}</div>
            <div className="text-sm text-[var(--muted-foreground)]">{snapshot.usageMonth}</div>
          </CardContent>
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
    </div>
  );
}
