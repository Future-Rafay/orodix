import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { PosLayoutDesigner } from "@/features/pos/components/pos-layout-designer";
import {
  getPosDashboardLayouts,
  getPosLaunchContext,
} from "@/features/pos/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type PosLayoutSettingsPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function PosLayoutSettingsPage({
  params,
}: PosLayoutSettingsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("POS.designer");
  const tenantContext = await requireCurrentTenantContext(locale);
  const [launchContext, layouts] = await Promise.all([
    getPosLaunchContext(
      tenantContext.currentTenant.id,
      tenantContext.currentUserId,
    ),
    getPosDashboardLayouts(tenantContext.currentTenant.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <PosLayoutDesigner
        tenantId={tenantContext.currentTenant.id}
        branches={launchContext.branches}
        terminals={launchContext.terminals}
        items={launchContext.items}
        categories={launchContext.categories}
        productGroups={launchContext.productGroups}
        initialLayout={layouts[0]?.layout_schema}
        hasSavedLayouts={layouts.length > 0}
      />
    </div>
  );
}
