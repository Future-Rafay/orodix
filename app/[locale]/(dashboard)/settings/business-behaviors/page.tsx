import { PageHeader } from "@/components/layout/page-header";
import { BUSINESS_BEHAVIOR_MODULES } from "@/features/business-behaviors/registry";
import { BusinessBehaviorSettings } from "@/features/business-behaviors/components/business-behavior-settings";
import { listTenantBusinessBehaviorSettings } from "@/features/business-behaviors/server";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type BusinessBehaviorsPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function BusinessBehaviorsPage({
  params,
}: BusinessBehaviorsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const settings = await listTenantBusinessBehaviorSettings(currentTenant.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Business Behaviors"
        description="Enable reusable industry behavior modules for POS runtime, product fields, and future reports."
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
