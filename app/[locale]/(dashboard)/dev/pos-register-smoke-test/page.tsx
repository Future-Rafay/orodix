import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getOpenRegisterSession,
  getPosTerminalManagementEntries,
} from "@/features/pos/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type SmokeTestPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ terminalId?: string }>;
};

export default async function PosRegisterSmokeTestPage({
  params,
  searchParams,
}: SmokeTestPageProps) {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const selectedTerminalId = (await searchParams)?.terminalId ?? "";
  const tenantContext = await requireCurrentTenantContext(locale);
  const terminals = await getPosTerminalManagementEntries(
    tenantContext.currentTenant.id,
  );

  const selectedTerminal =
    terminals.find((terminal) => terminal.id === selectedTerminalId) ??
    terminals[0] ??
    null;
  const openSession = selectedTerminal
    ? await getOpenRegisterSession(
        tenantContext.currentTenant.id,
        selectedTerminal.id,
      )
    : null;

  const checks = [
    {
      label: "Current user",
      value: tenantContext.currentUserId
        ? `${tenantContext.currentUserId} (${tenantContext.currentUserEmail ?? "no email"})`
        : "Missing",
      ok: Boolean(tenantContext.currentUserId),
    },
    {
      label: "Current tenant",
      value: tenantContext.currentTenant.name,
      ok: Boolean(tenantContext.currentTenant.id),
    },
    {
      label: "Terminal selected",
      value: selectedTerminal
        ? `${selectedTerminal.name} (${selectedTerminal.code})`
        : "No terminal selected",
      ok: Boolean(selectedTerminal),
    },
    {
      label: "Branch assigned",
      value: selectedTerminal?.branch?.name ?? selectedTerminal?.branch_id ?? "-",
      ok: Boolean(selectedTerminal?.branch_id),
    },
    {
      label: "Terminal active",
      value: selectedTerminal?.is_active ? "Active" : "Inactive",
      ok: Boolean(selectedTerminal?.is_active),
    },
    {
      label: "Open session check",
      value: openSession ? openSession.id : "No open session",
      ok: Boolean(openSession),
    },
    {
      label: "Dry-run mode",
      value: "Enabled",
      ok: true,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="POS register smoke test"
        description="Development-only dry-run validation for POS register setup."
        action={
          <Link
            href={buildLocalePath(locale, "/pos") as Route}
            className={buttonVariants({ variant: "secondary" })}
          >
            Back to POS
          </Link>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {terminals.map((terminal) => (
          <Link
            key={terminal.id}
            href={
              buildLocalePath(
                locale,
                `/dev/pos-register-smoke-test?terminalId=${terminal.id}`,
              ) as Route
            }
          >
            <Card
              className={`border-white/70 bg-white/88 transition hover:border-[var(--primary)] ${selectedTerminal?.id === terminal.id ? "ring-2 ring-[var(--primary)]" : ""}`}
            >
              <CardHeader>
                <CardTitle>{terminal.name}</CardTitle>
                <CardDescription>
                  {terminal.code} - {terminal.branch?.name ?? terminal.branch_id}
                </CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-[var(--muted-foreground)]">
                {terminal.require_open_session
                  ? "Requires open session"
                  : "Session optional"}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>Dry-run validation</CardTitle>
          <CardDescription>
            No inserts are performed here. Use this to verify the register
            prerequisites before opening a live session.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {checks.map((check) => (
            <div
              key={check.label}
              className={`rounded-2xl border p-4 text-sm ${check.ok ? "border-emerald-200 bg-emerald-50 text-emerald-950" : "border-amber-200 bg-amber-50 text-amber-950"}`}
            >
              <div className="text-xs uppercase tracking-wide opacity-70">
                {check.label}
              </div>
              <div className="mt-1 font-medium">{check.value}</div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
