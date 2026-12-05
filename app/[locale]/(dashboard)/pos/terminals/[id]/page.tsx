import { notFound } from "next/navigation";
import type { Route } from "next";
import Link from "next/link";
import { SquareArrowOutUpRight } from "lucide-react";

import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { TerminalForm } from "@/features/pos/components/terminal-form";
import { savePosTerminalAction } from "@/features/pos/actions/pos-actions";
import {
  getPosDashboardLayouts,
  getPosLaunchContext,
  getPosTerminalById,
} from "@/features/pos/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type EditPosTerminalPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function EditPosTerminalPage({ params }: EditPosTerminalPageProps) {
  const { locale: localeParam = "en", id } = (await params) ?? {};
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const tenantContext = await requireCurrentTenantContext(locale);
  const t = await getTranslations("POS.terminalForm");
  const hub = await getTranslations("POS.hub");
  const terminalsT = await getTranslations("POS.terminals");
  const [terminal, launchContext, layouts] = await Promise.all([
    getPosTerminalById(tenantContext.currentTenant.id, id),
    getPosLaunchContext(tenantContext.currentTenant.id, tenantContext.currentUserId),
    getPosDashboardLayouts(tenantContext.currentTenant.id),
  ]);

  if (!terminal) notFound();

  async function saveTerminal(formData: FormData) {
    "use server";
    await savePosTerminalAction({
      locale,
      tenantId: tenantContext.currentTenant.id,
      formData,
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/pos/terminals"), label: terminalsT("title") }}
        title={terminal.name}
        description={t("editDescription")}
        action={
          <Link
            href={buildLocalePath(locale, `/pos/register?terminalId=${terminal.id}`) as Route}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants()}
          >
            <SquareArrowOutUpRight className="size-4" />
            {hub("openNewTab")}
          </Link>
        }
      />
      <TerminalForm
        locale={locale}
        terminal={terminal}
        branches={launchContext.branches}
        locations={launchContext.locations}
        layouts={layouts}
        action={saveTerminal}
      />
    </div>
  );
}
