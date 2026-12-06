import { getTranslations, setRequestLocale } from "next-intl/server";

import { AuthHeading } from "@/features/auth/components/auth-heading";
import { Card, CardContent } from "@/components/ui/card";
import { InviteAcceptPanel } from "@/features/team/components/invite-accept-panel";
import { normalizeEmail } from "@/features/team/roles";
import { getInvitationByToken } from "@/features/team/server/repository";
import { getServerAuthSession } from "@/lib/auth/session";
import { isLocale } from "@/lib/i18n";

type InvitePageProps = {
  params: Promise<{ locale: string; token: string }>;
};

/** Public page behind the invite email link: sign in or create an account, then join the workspace. */
export default async function InvitePage({ params }: InvitePageProps) {
  const { locale, token } = await params;
  if (isLocale(locale)) setRequestLocale(locale);

  const t = await getTranslations("Team");
  const [invitation, authState] = await Promise.all([getInvitationByToken(token), getServerAuthSession()]);

  if (!invitation || invitation.state !== "pending") {
    const state = invitation?.state ?? "not-found";
    return (
      <div className="w-full max-w-md space-y-6">
        <AuthHeading eyebrow={t("accept.eyebrow")} title={t(`accept.unavailable.${state}`)} description={t("accept.unavailableHint")} />
      </div>
    );
  }

  const role = t(`roles.${invitation.role}`);
  const signedInEmail = authState.user?.email ? normalizeEmail(authState.user.email) : null;

  return (
    <div className="w-full max-w-md space-y-6">
      <AuthHeading
        eyebrow={t("accept.eyebrow")}
        title={t("accept.title", { tenant: invitation.tenantName })}
        description={t("accept.description", { role, email: invitation.email })}
      />
      {signedInEmail === null ? (
        <InviteAcceptPanel token={token} email={invitation.email} mode="sign-up" />
      ) : signedInEmail === invitation.email ? (
        <InviteAcceptPanel token={token} email={invitation.email} mode="accept" />
      ) : (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            {t("accept.wrongAccount", { current: signedInEmail, invited: invitation.email })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
