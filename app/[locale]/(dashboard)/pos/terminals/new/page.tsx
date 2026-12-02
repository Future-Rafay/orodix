import { PageHeader } from "@/components/layout/page-header";
import { TerminalForm } from "@/features/pos/components/terminal-form";
import { savePosTerminalAction } from "@/features/pos/actions/pos-actions";
import { getPosDashboardLayouts, getPosLaunchContext } from "@/features/pos/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type NewPosTerminalPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function NewPosTerminalPage({ params }: NewPosTerminalPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const tenantContext = await requireCurrentTenantContext(locale);
  const [launchContext, layouts] = await Promise.all([
    getPosLaunchContext(tenantContext.currentTenant.id, tenantContext.currentUserId),
    getPosDashboardLayouts(tenantContext.currentTenant.id),
  ]);

  async function saveTerminal(formData: FormData) {
    "use server";
    await savePosTerminalAction({
      locale,
      tenantId: tenantContext.currentTenant.id,
      formData,
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create POS terminal"
        description="Create a browser register and assign its branch, layout, session policy, and hardware placeholders."
      />
      <TerminalForm
        locale={locale}
        branches={launchContext.branches}
        locations={launchContext.locations}
        layouts={layouts}
        action={saveTerminal}
      />
    </div>
  );
}
