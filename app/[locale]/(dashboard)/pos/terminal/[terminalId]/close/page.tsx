import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { CloseSessionForm } from "@/features/pos/components/close-session-form";
import {
  getOpenRegisterSession,
  getPosRegisterSessionSummary,
  getPosTerminalById,
} from "@/features/pos/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type ClosePosTerminalPageProps = {
  params: Promise<{ locale: string; terminalId: string }>;
};

export default async function ClosePosTerminalPage({ params }: ClosePosTerminalPageProps) {
  const { locale: localeParam = "en", terminalId } = (await params) ?? {};
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("POS.session");
  const tenantContext = await requireCurrentTenantContext(locale);
  const [terminal, session] = await Promise.all([
    getPosTerminalById(tenantContext.currentTenant.id, terminalId),
    getOpenRegisterSession(tenantContext.currentTenant.id, terminalId),
  ]);

  if (!terminal || !session) notFound();
  const summary = await getPosRegisterSessionSummary(
    tenantContext.currentTenant.id,
    session.id,
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("closeTitle")} description={t("closeDescription")} />
      <CloseSessionForm
        locale={locale}
        tenantId={tenantContext.currentTenant.id}
        terminalId={terminal.id}
        session={session}
        summary={summary}
      />
    </div>
  );
}
