import type { Route } from "next";
import Link from "next/link";

import { MonitorCog, SquareArrowOutUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { OpenSessionForm } from "@/features/pos/components/open-session-form";
import { PosRegister } from "@/features/pos/components/pos-register";
import {
  getHeldPosSales,
  getOpenRegisterSession,
  getPosDashboardLayouts,
  getPosLaunchContext,
  getPosSessionSalesHistory,
  getPosTerminalById,
  getPosTerminalManagementEntries,
  getResolvedPosLayout,
} from "@/features/pos/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type PosRegisterPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ terminalId?: string }>;
};

export default async function PosRegisterPage({
  params,
  searchParams,
}: PosRegisterPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const terminalId = (await searchParams)?.terminalId ?? "";
  const tenantContext = await requireCurrentTenantContext(locale);

  const t = await getTranslations({ locale, namespace: "POS.registerPage" });
  const hub = await getTranslations({ locale, namespace: "POS.hub" });
  const terminalsT = await getTranslations({ locale, namespace: "POS.terminals" });

  if (!terminalId) {
    const terminals = await getPosTerminalManagementEntries(
      tenantContext.currentTenant.id,
    );

    return (
      <div className="space-y-6 p-4 md:p-6">
        <PageHeader
          back={{ href: buildLocalePath(locale, "/pos"), label: hub("title") }}
          title={t("title")}
          description={t("selectDescription")}
        />
        {terminals.length === 0 ? (
          <EmptyState
            icon={<MonitorCog />}
            title={hub("noTerminalTitle")}
            description={hub("noTerminalDescription")}
            action={
              <Link href={buildLocalePath(locale, "/pos/terminals/new") as Route} className={buttonVariants()}>
                {hub("createTerminal")}
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {terminals.map((terminal) => (
              <Card key={terminal.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle>{terminal.name}</CardTitle>
                      <CardDescription>
                        {terminal.code} - {terminal.branch?.name ?? hub("unassignedBranch")}
                      </CardDescription>
                    </div>
                    <StatusBadge
                      status={terminal.is_active ? "active" : "inactive"}
                      label={terminal.is_active ? terminalsT("active") : terminalsT("inactive")}
                    />
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    {terminal.require_open_session ? t("sessionRequired") : t("sessionOptional")}
                  </p>
                  <div className="flex gap-2">
                    <Link href={buildLocalePath(locale, `/pos/register?terminalId=${terminal.id}`) as Route} className={`${buttonVariants()} flex-1`}>
                      {hub("openRegister")}
                    </Link>
                    <Link
                      href={buildLocalePath(locale, `/pos/register?terminalId=${terminal.id}`) as Route}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={hub("openNewTab")}
                      title={hub("openNewTab")}
                      className={buttonVariants({ variant: "outline", size: "icon" })}
                    >
                      <SquareArrowOutUpRight className="size-4" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  const [terminal, session, launchContext, layouts] = await Promise.all([
    getPosTerminalById(tenantContext.currentTenant.id, terminalId),
    getOpenRegisterSession(tenantContext.currentTenant.id, terminalId),
    getPosLaunchContext(tenantContext.currentTenant.id, tenantContext.currentUserId),
    getPosDashboardLayouts(tenantContext.currentTenant.id),
  ]);

  if (!terminal) {
    return (
      <div className="space-y-6 p-4 md:p-6">
        <PageHeader
          back={{ href: buildLocalePath(locale, "/pos"), label: hub("title") }}
          title={t("title")}
        />
        <EmptyState
          icon={<MonitorCog />}
          title={t("notFound")}
          description={t("selectDescription")}
          action={
            <Link href={buildLocalePath(locale, "/pos/register") as Route} className={buttonVariants()}>
              {t("selectTerminal")}
            </Link>
          }
        />
      </div>
    );
  }

  if (!terminal.is_active) {
    return (
      <div className="space-y-6 p-4 md:p-6">
        <PageHeader
          back={{ href: buildLocalePath(locale, "/pos/register"), label: t("selectTerminal") }}
          title={terminal.name}
        />
        <EmptyState
          icon={<MonitorCog />}
          title={t("inactive")}
          description={t("activateHint")}
          action={
            <Link href={buildLocalePath(locale, "/pos/terminals") as Route} className={buttonVariants()}>
              {t("manageTerminals")}
            </Link>
          }
        />
      </div>
    );
  }

  const assignedLayoutId =
    typeof terminal.config?.assignedLayoutId === "string"
      ? terminal.config.assignedLayoutId
      : null;
  const assignedLayout = assignedLayoutId
    ? layouts.find(
        (layout) => layout.id === assignedLayoutId && layout.status === "published",
      )
    : null;
  const resolvedLayout =
    assignedLayout ??
    (await getResolvedPosLayout({
      tenantId: tenantContext.currentTenant.id,
      branchId: terminal.branch_id,
      terminalId: terminal.id,
    }));
  const terminalSummary = launchContext.terminals.find(
    (entry) => entry.id === terminal.id,
  );
  const currentOpenSessionId = session ? session.id : null;
  const salesHistory = session
    ? await getPosSessionSalesHistory(tenantContext.currentTenant.id, session.id)
    : [];
  const heldSales = await getHeldPosSales({
    tenantId: tenantContext.currentTenant.id,
    terminalId: terminal.id,
    registerSessionId: session?.id ?? null,
  });

  return (
    <div className="space-y-6 p-3 md:p-4">
      {terminal.require_open_session && !session ? (
        <>
          <PageHeader
            back={{ href: buildLocalePath(locale, "/pos/register"), label: t("selectTerminal") }}
            title={t("openSessionTitle")}
            description={terminal.name}
          />
          <OpenSessionForm
            locale={locale}
            tenantId={tenantContext.currentTenant.id}
            terminal={terminal}
            branchLabel={terminalSummary?.branch?.name ?? terminal.branch_id}
            cashierLabel={tenantContext.currentUserName ?? tenantContext.currentUserEmail}
            debugInfo={{
              tenantId: tenantContext.currentTenant.id,
              userId: tenantContext.currentUserId,
              userEmail: tenantContext.currentUserEmail,
              terminalId: terminal.id,
              terminalCode: terminal.code,
              terminalName: terminal.name,
              terminalBranchId: terminal.branch_id,
              terminalBranchLabel: terminalSummary?.branch?.name ?? terminal.branch_id,
              terminalActive: terminal.is_active,
              requireOpenSession: terminal.require_open_session,
              currentOpenSessionId,
            }}
          />
        </>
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
          layout={resolvedLayout}
          cashierLabel={tenantContext.currentUserName ?? tenantContext.currentUserEmail}
          branchLabel={terminalSummary?.branch?.name ?? terminal.branch_id}
          salesHistory={salesHistory}
          heldSales={heldSales}
          behaviorHooks={launchContext.behaviorHooks}
        />
      )}
    </div>
  );
}
