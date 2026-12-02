import type { Route } from "next";
import Link from "next/link";
import { MonitorCog, Pencil, Power, Printer, SquareArrowOutUpRight } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { togglePosTerminalActiveAction } from "@/features/pos/actions/pos-actions";
import { getPosTerminalManagementEntries } from "@/features/pos/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type PosTerminalsPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function PosTerminalsPage({ params }: PosTerminalsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const tenantContext = await requireCurrentTenantContext(locale);
  const terminals = await getPosTerminalManagementEntries(tenantContext.currentTenant.id);

  async function toggleTerminal(formData: FormData) {
    "use server";
    await togglePosTerminalActiveAction({
      locale,
      tenantId: tenantContext.currentTenant.id,
      terminalId: String(formData.get("terminalId") ?? ""),
      isActive: String(formData.get("nextActive") ?? "") === "true",
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="POS terminals"
        description="Configure browser-based registers, branch assignment, session policy, and device placeholders."
        action={
          <Link href={buildLocalePath(locale, "/pos/terminals/new") as Route} className={buttonVariants()}>
            <MonitorCog className="size-4" />
            Create Terminal
          </Link>
        }
      />

      <Card className="border-white/70 bg-white/88">
        <CardContent className="p-0">
          {terminals.length === 0 ? (
            <div className="space-y-4 p-6">
              <div>
                <h2 className="text-lg font-semibold">Create a POS terminal before starting sales.</h2>
                <p className="text-sm text-[var(--muted-foreground)]">
                  A terminal connects the selling screen to a branch, inventory location, register session rules, and layout.
                </p>
              </div>
              <Link href={buildLocalePath(locale, "/pos/terminals/new") as Route} className={buttonVariants()}>
                Create Terminal
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="border-b border-[var(--border)] text-xs uppercase text-[var(--muted-foreground)]">
                  <tr>
                    <th className="px-4 py-3">Terminal name</th>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Branch</th>
                    <th className="px-4 py-3">Assigned layout</th>
                    <th className="px-4 py-3">Active</th>
                    <th className="px-4 py-3">Require open session</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {terminals.map((terminal) => (
                    <tr key={terminal.id} className="border-b border-[var(--border)] last:border-0">
                      <td className="px-4 py-4 font-medium">{terminal.name}</td>
                      <td className="px-4 py-4">{terminal.code}</td>
                      <td className="px-4 py-4">{terminal.branch?.name ?? terminal.branch_id}</td>
                      <td className="px-4 py-4">{terminal.assignedLayout?.name ?? "Starter layout"}</td>
                      <td className="px-4 py-4">
                        <Badge variant={terminal.is_active ? "soft" : "danger"}>
                          {terminal.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-4 py-4">{terminal.require_open_session ? "Yes" : "No"}</td>
                      <td className="px-4 py-4">
                        <div className="flex justify-end gap-2">
                          <Link href={buildLocalePath(locale, `/pos/terminals/${terminal.id}`) as Route}>
                            <Button size="sm" variant="secondary">
                              <Pencil className="size-4" />
                              Edit
                            </Button>
                          </Link>
                          <form action={toggleTerminal}>
                            <input type="hidden" name="terminalId" value={terminal.id} />
                            <input type="hidden" name="nextActive" value={terminal.is_active ? "false" : "true"} />
                            <Button size="sm" variant="secondary" type="submit">
                              <Power className="size-4" />
                              {terminal.is_active ? "Deactivate" : "Activate"}
                            </Button>
                          </form>
                          <Link href={buildLocalePath(locale, `/pos/register?terminalId=${terminal.id}`) as Route}>
                            <Button size="sm">
                              <SquareArrowOutUpRight className="size-4" />
                              Open Register
                            </Button>
                          </Link>
                          <Link
                            href={buildLocalePath(locale, `/pos/register?terminalId=${terminal.id}`) as Route}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Button size="sm" variant="secondary">
                              <SquareArrowOutUpRight className="size-4" />
                              Open POS Register
                            </Button>
                          </Link>
                          <Button size="sm" variant="outline" type="button" disabled>
                            <Printer className="size-4" />
                            Test printer
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
