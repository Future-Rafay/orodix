import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { PosLayoutDesigner } from "@/features/pos/components/pos-layout-designer";
import {
  getPosDashboardLayouts,
  getPosLaunchContext,
} from "@/features/pos/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type PosLayoutDesignerPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function PosLayoutDesignerPage({
  params,
}: PosLayoutDesignerPageProps) {
  const { locale: localeParam = "en", id } = (await params) ?? {};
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
  const layout = layouts.find((entry) => entry.id === id) ?? layouts[0] ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={layout?.name ?? t("title")}
        description={t("description")}
      />
      <PosLayoutDesigner
        tenantId={tenantContext.currentTenant.id}
        branches={launchContext.branches}
        terminals={launchContext.terminals}
        items={launchContext.items}
        categories={launchContext.categories}
        productGroups={launchContext.productGroups}
        initialLayout={layout?.layout_schema}
      />
    </div>
  );
}
