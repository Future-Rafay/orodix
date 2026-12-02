import type { Route } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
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

  if (!terminalId) {
    const terminals = await getPosTerminalManagementEntries(
      tenantContext.currentTenant.id,
    );

    return (
      <div className="space-y-6 p-4 md:p-6">
        <PageHeader
          title="Start POS Register"
          description="Select the terminal for this browser before selling."
          action={
            <Link
              href={buildLocalePath(locale, "/pos/register") as Route}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "secondary" })}
            >
              Open POS Register
            </Link>
          }
        />
        {terminals.length === 0 ? (
          <Card className="border-white/70 bg-white/88">
            <CardHeader>
              <CardTitle>Create a POS terminal before starting sales.</CardTitle>
              <CardDescription>
                A terminal assigns the branch, layout, session requirement, and browser hardware placeholders.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link href={buildLocalePath(locale, "/pos/terminals/new") as Route} className={buttonVariants()}>
                Create Terminal
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {terminals.map((terminal) => (
              <Card key={terminal.id} className="border-white/70 bg-white/88">
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle>{terminal.name}</CardTitle>
                      <CardDescription>
                        {terminal.code} - {terminal.branch?.name ?? terminal.branch_id}
                      </CardDescription>
                    </div>
                    <Badge variant={terminal.is_active ? "soft" : "danger"}>
                      {terminal.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-2xl bg-[var(--muted)] p-4 text-sm text-[var(--muted-foreground)]">
                    {terminal.require_open_session
                      ? "Open session required"
                      : "Session optional"}
                  </div>
                  <div className="grid gap-2">
                    <Link href={buildLocalePath(locale, `/pos/register?terminalId=${terminal.id}`) as Route} className={`${buttonVariants()} w-full`}>
                      Open Register
                    </Link>
                    <Link
                      href={buildLocalePath(locale, `/pos/register?terminalId=${terminal.id}`) as Route}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${buttonVariants({ variant: "secondary" })} w-full`}
                    >
                      Open POS Register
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
          title="Start POS Register"
          description="The selected terminal could not be found."
          action={
            <Link
              href={buildLocalePath(locale, "/pos/register") as Route}
              className={buttonVariants({ variant: "secondary" })}
            >
              Select Terminal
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
          title={terminal.name}
          description="This terminal is inactive and cannot start sales."
          action={
            <Link
              href={buildLocalePath(locale, `/pos/register?terminalId=${terminal.id}`) as Route}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "secondary" })}
            >
              Open POS Register
            </Link>
          }
        />
        <Card className="border-white/70 bg-white/88">
          <CardContent className="space-y-4 p-6">
            <p className="text-sm text-[var(--muted-foreground)]">
              Activate the terminal from terminal management before opening the register.
            </p>
            <Link href={buildLocalePath(locale, "/pos/terminals") as Route} className={buttonVariants()}>
              Manage Terminals
            </Link>
          </CardContent>
        </Card>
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
      <PageHeader
        title={terminal.require_open_session && !session ? "Open Register" : "POS Register"}
        description="Browser-based cashier mode for the selected terminal."
        action={
          <Link
            href={buildLocalePath(locale, `/pos/register?terminalId=${terminal.id}`) as Route}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "secondary" })}
          >
            Open POS Register
          </Link>
        }
      />
      {terminal.require_open_session && !session ? (
        <>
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
