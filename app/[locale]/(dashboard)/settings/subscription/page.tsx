import { getTranslations } from "next-intl/server";

import { StatCard } from "@/components/layout/stat-card";
import { PageHeader } from "@/components/layout/page-header";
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
        <div role="status" className="rounded-md bg-warning-soft px-4 py-3 text-sm text-warning">
          {t(`notices.${noticeKey}`, { issued, quota })}
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label={t("cards.plan")} value={t(`plans.${snapshot.subscription?.status ?? "active"}`)} />
        <StatCard label={t("cards.invoiceUsage")} value={`${issued} / ${quota}`} hint={snapshot.usageMonth} tone={noticeKey ? "warning" : "default"} />
        <StatCard label={t("cards.users")} value={snapshot.userCount} />
        <StatCard label={t("cards.items")} value={snapshot.itemCount} />
      </div>
    </div>
  );
}
