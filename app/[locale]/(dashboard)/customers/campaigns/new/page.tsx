import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { CampaignEditor } from "@/features/email-marketing/components/campaign-editor";
import { getTenantSenderInfo } from "@/features/email-marketing/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

export default async function NewCampaignPage({ params }: { params: Promise<{ locale: string }> }) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("EmailMarketing");
  const { currentTenant, currentMembershipRole } = await requireCurrentTenantContext(locale);
  if (!["owner", "admin", "manager"].includes(currentMembershipRole)) redirect(buildLocalePath(locale, "/customers/campaigns"));
  const senderTenant = await getTenantSenderInfo(currentTenant.id);

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/customers/campaigns"), label: t("list.title") }}
        title={t("editor.titleNew")}
        description={t("editor.description")}
      />
      <CampaignEditor tenantId={currentTenant.id} tenantName={senderTenant?.name ?? currentTenant.name} shopUrl={senderTenant?.website ?? ""} />
    </div>
  );
}
