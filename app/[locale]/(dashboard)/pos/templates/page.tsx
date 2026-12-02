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

  return (
    <div className="space-y-6">
      <PageHeader
        title="POS Business Templates"
        description="Create editable starter categories, product groups, POS layouts, and restaurant tables from a business template."
      />
      <TemplateSelection
        tenantId={tenantContext.currentTenant.id}
        branch={tenantContext.currentBranch}
        locale={locale}
      />
    </div>
  );
}
