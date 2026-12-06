import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { TeamManager } from "@/features/team/components/team-manager";
import { listTeam } from "@/features/team/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type UsersRolesPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function UsersRolesPage({ params }: UsersRolesPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Team");
  const { currentTenant, currentMembershipRole, currentUserId } = await requireCurrentTenantContext(locale);
  const { members, invitations } = await listTeam(currentTenant.id);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <TeamManager
        tenantId={currentTenant.id}
        actorRole={currentMembershipRole}
        actorUserId={currentUserId}
        members={members}
        invitations={invitations}
      />
    </div>
  );
}
