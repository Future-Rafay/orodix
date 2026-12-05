import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { MonitorCog, Pencil, Power, SquareArrowOutUpRight } from "lucide-react";

import { DataTable } from "@/components/layout/data-table";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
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
  const t = await getTranslations("POS.terminals");
  const hub = await getTranslations("POS.hub");

  async function toggleTerminal(formData: FormData) {
    "use server";
    await togglePosTerminalActiveAction({
      locale,
      tenantId: tenantContext.currentTenant.id,
      terminalId: String(formData.get("terminalId") ?? ""),
      isActive: String(formData.get("nextActive") ?? "") === "true",
    });
  }

  const createLink = (
    <Link href={buildLocalePath(locale, "/pos/terminals/new") as Route} className={buttonVariants()}>
      <MonitorCog />
      {t("create")}
    </Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/pos"), label: hub("title") }}
        title={t("title")}
        description={t("description")}
        action={createLink}
      />

      <DataTable
        data={terminals}
        rowKey={(terminal) => terminal.id}
        emptyState={<EmptyState icon={<MonitorCog />} title={t("emptyTitle")} description={t("emptyDescription")} action={createLink} />}
        rowActions={(terminal) => (
          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
            <Link
              href={buildLocalePath(locale, `/pos/register?terminalId=${terminal.id}`) as Route}
              className={buttonVariants({ size: "sm" })}
            >
              {hub("openRegister")}
            </Link>
            <Link
              href={buildLocalePath(locale, `/pos/register?terminalId=${terminal.id}`) as Route}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={hub("openNewTab")}
              title={hub("openNewTab")}
              className={buttonVariants({ size: "icon-sm", variant: "outline" })}
            >
              <SquareArrowOutUpRight />
            </Link>
            <Link
              href={buildLocalePath(locale, `/pos/terminals/${terminal.id}`) as Route}
              aria-label={t("edit")}
              title={t("edit")}
              className={buttonVariants({ size: "icon-sm", variant: "ghost" })}
            >
              <Pencil />
            </Link>
            <form action={toggleTerminal}>
              <input type="hidden" name="terminalId" value={terminal.id} />
              <input type="hidden" name="nextActive" value={terminal.is_active ? "false" : "true"} />
              <Button size="sm" variant="ghost" type="submit">
                <Power />
                {terminal.is_active ? t("deactivate") : t("activate")}
              </Button>
            </form>
          </div>
        )}
        columns={[
          { key: "name", header: t("columns.name"), mobile: "title", cell: (terminal) => <span className="font-medium">{terminal.name}</span> },
          { key: "code", header: t("columns.code"), cell: (terminal) => terminal.code },
          { key: "branch", header: t("columns.branch"), cell: (terminal) => terminal.branch?.name ?? hub("unassignedBranch") },
          {
            key: "layout",
            header: t("columns.layout"),
            className: "hidden lg:table-cell",
            cell: (terminal) => terminal.assignedLayout?.name ?? t("starterLayout"),
          },
          {
            key: "state",
            header: t("columns.state"),
            mobile: "badge",
            cell: (terminal) => (
              <StatusBadge status={terminal.is_active ? "active" : "inactive"} label={terminal.is_active ? t("active") : t("inactive")} />
            ),
          },
          {
            key: "requireSession",
            header: t("columns.requireSession"),
            className: "hidden xl:table-cell",
            cell: (terminal) => (terminal.require_open_session ? t("yes") : t("no")),
          },
        ]}
      />
    </div>
  );
}
