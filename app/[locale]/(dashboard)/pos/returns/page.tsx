import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { PosReturnPanel } from "@/features/pos/components/pos-return-panel";
import { getPosLaunchContext } from "@/features/pos/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type PosReturnsPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function PosReturnsPage({ params }: PosReturnsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("POS.returns");
  const tenantContext = await requireCurrentTenantContext(locale);
  const launchContext = await getPosLaunchContext(
    tenantContext.currentTenant.id,
    tenantContext.currentUserId,
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <PosReturnPanel
        locale={locale}
        tenantId={tenantContext.currentTenant.id}
        terminals={launchContext.terminals}
        activeSessions={launchContext.activeSessions}
      />
    </div>
  );
}
