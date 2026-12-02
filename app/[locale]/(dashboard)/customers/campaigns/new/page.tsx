import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { CampaignEditor } from "@/features/email-marketing/components/campaign-editor";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

export default async function NewCampaignPage({ params }: { params: Promise<{ locale: string }> }) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("EmailMarketing");
  const { currentTenant, currentMembershipRole } = await requireCurrentTenantContext(locale);
  if (!["owner", "admin", "manager"].includes(currentMembershipRole)) redirect(buildLocalePath(locale, "/customers/campaigns"));

  return (
    <div className="space-y-6">
      <PageHeader title={t("editor.titleNew")} description={t("editor.description")} />
      <CampaignEditor tenantId={currentTenant.id} />
    </div>
  );
}
