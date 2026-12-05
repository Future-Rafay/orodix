import { getTranslations } from "next-intl/server";

import { buildLocalePath } from "@/lib/auth/paths";
import { PageHeader } from "@/components/layout/page-header";
import { TemplateSelection } from "@/features/pos/templates/template-selection";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type PosTemplatesPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function PosTemplatesPage({
  params,
}: PosTemplatesPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const tenantContext = await requireCurrentTenantContext(locale);
  const tp = await getTranslations({ locale, namespace: "POS.templatesPage" });
  const t = await getTranslations({ locale, namespace: "POS.hub" });

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/pos"), label: t("title") }}
        title={tp("pageTitle")}
        description={tp("pageDescription")}
      />
      <TemplateSelection
        tenantId={tenantContext.currentTenant.id}
        branch={tenantContext.currentBranch}
        locale={locale}
      />
    </div>
  );
}
