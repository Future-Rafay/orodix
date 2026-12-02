import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { ContextHelpLink } from "@/components/help/context-help-link";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { OpenSessionForm } from "@/features/pos/components/open-session-form";
import { PosRegister } from "@/features/pos/components/pos-register";
import {
  getOpenRegisterSession,
  getHeldPosSales,
  getPosLaunchContext,
  getPosSessionSalesHistory,
  getPosTerminalById,
  getResolvedPosLayout,
} from "@/features/pos/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type PosTerminalPageProps = {
  params: Promise<{ locale: string; terminalId: string }>;
};

export default async function PosTerminalPage({
  params,
}: PosTerminalPageProps) {
  const { locale: localeParam = "en", terminalId } = (await params) ?? {};
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("POS.terminal");
  const tenantContext = await requireCurrentTenantContext(locale);
  const [terminal, session, launchContext] = await Promise.all([
    getPosTerminalById(tenantContext.currentTenant.id, terminalId),
    getOpenRegisterSession(tenantContext.currentTenant.id, terminalId),
    getPosLaunchContext(
      tenantContext.currentTenant.id,
      tenantContext.currentUserId,
    ),
  ]);

  if (!terminal) notFound();

  const layout = await getResolvedPosLayout({
    tenantId: tenantContext.currentTenant.id,
    branchId: terminal.branch_id,
    terminalId: terminal.id,
  });
  const terminalSummary = launchContext.terminals.find(
    (entry) => entry.id === terminal.id,
  );
  const currentOpenSessionId = session ? session.id : null;
  const salesHistory = session
    ? await getPosSessionSalesHistory(
        tenantContext.currentTenant.id,
        session.id,
      )
    : [];
  const heldSales = await getHeldPosSales({
    tenantId: tenantContext.currentTenant.id,
    terminalId: terminal.id,
    registerSessionId: session?.id ?? null,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={terminal.name}
        description={t("description")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ContextHelpLink locale={locale} articleSlug="use-pos" />
            {session ? (
              <Link
                href={
                  buildLocalePath(
                    locale,
                    `/pos/terminal/${terminal.id}/close`,
                  ) as Route
                }
                className={buttonVariants({ variant: "secondary" })}
              >
                {t("closeSession")}
              </Link>
            ) : null}
          </div>
        }
      />

      {terminal.require_open_session && !session ? (
        <OpenSessionForm
          locale={locale}
          tenantId={tenantContext.currentTenant.id}
          terminal={terminal}
          branchLabel={terminalSummary?.branch?.name ?? terminal.branch_id}
          cashierLabel={
            tenantContext.currentUserName ?? tenantContext.currentUserEmail
          }
          debugInfo={{
            tenantId: tenantContext.currentTenant.id,
            userId: tenantContext.currentUserId,
            userEmail: tenantContext.currentUserEmail,
            terminalId: terminal.id,
            terminalCode: terminal.code,
            terminalName: terminal.name,
            terminalBranchId: terminal.branch_id,
            terminalBranchLabel:
              terminalSummary?.branch?.name ?? terminal.branch_id,
            terminalActive: terminal.is_active,
            requireOpenSession: terminal.require_open_session,
            currentOpenSessionId,
          }}
        />
      ) : (
        <PosRegister
          locale={locale}
          tenantId={tenantContext.currentTenant.id}
          terminal={terminal}
          session={session}
          items={launchContext.items}
          taxes={launchContext.taxes}
          categories={launchContext.categories}
          productGroups={launchContext.productGroups}
          productGroupItems={launchContext.productGroupItems}
          customers={launchContext.customers}
          locations={launchContext.locations}
          restaurantHalls={launchContext.restaurantHalls}
          restaurantTables={launchContext.restaurantTables}
          activeRestaurantOrders={launchContext.activeRestaurantOrders}
          role={launchContext.role}
          layout={layout}
          cashierLabel={
            tenantContext.currentUserName ?? tenantContext.currentUserEmail
          }
          branchLabel={terminalSummary?.branch?.name ?? terminal.branch_id}
          salesHistory={salesHistory}
          heldSales={heldSales}
          behaviorHooks={launchContext.behaviorHooks}
        />
      )}
    </div>
  );
}
