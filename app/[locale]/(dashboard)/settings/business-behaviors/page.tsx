import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { BUSINESS_BEHAVIOR_MODULES } from "@/features/business-behaviors/registry";
import { BusinessBehaviorSettings } from "@/features/business-behaviors/components/business-behavior-settings";
import { listTenantBusinessBehaviorSettings } from "@/features/business-behaviors/server";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";
import { appRoutes } from "@/lib/routes";

type BusinessBehaviorsPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function BusinessBehaviorsPage({
  params,
}: BusinessBehaviorsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Settings.businessBehaviors");
  const companyT = await getTranslations("Settings.company");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const settings = await listTenantBusinessBehaviorSettings(currentTenant.id);

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: appRoutes.company(locale), label: companyT("title") }}
        title={t("title")}
        description={t("description")}
      />
      <BusinessBehaviorSettings
        tenantId={currentTenant.id}
        locale={locale}
        modules={[...BUSINESS_BEHAVIOR_MODULES]}
        settings={settings}
      />
    </div>
  );
}
