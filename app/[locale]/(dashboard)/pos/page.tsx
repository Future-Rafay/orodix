import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { BarChart3, LayoutDashboard, MonitorCog, Play, Settings, ShoppingCart, Wand2 } from "lucide-react";

import { ContextHelpLink } from "@/components/help/context-help-link";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TerminalLauncher } from "@/features/pos/components/terminal-launcher";
import { getPosTerminalManagementEntries } from "@/features/pos/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { appRoutes } from "@/lib/routes";
import { isLocale, type Locale } from "@/lib/i18n";

type PosPageProps = {
  params: Promise<{ locale: string }>;
};

const cards = [
  { key: "register", href: "/pos/register", icon: Play },
  { key: "terminals", href: "/pos/terminals", icon: MonitorCog },
  { key: "layouts", href: "/pos/layouts", icon: LayoutDashboard },
  { key: "templates", href: "/pos/templates", icon: Wand2 },
  { key: "settings", href: "/pos/settings", icon: Settings },
  { key: "history", href: "/reports/sales", icon: BarChart3 },
] as const;

export default async function PosPage({ params }: PosPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const tenantContext = await requireCurrentTenantContext(locale);
  const terminals = await getPosTerminalManagementEntries(tenantContext.currentTenant.id);
  const t = await getTranslations("POS.hub");

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ContextHelpLink locale={locale} articleSlug="use-pos" />
            <Link href={appRoutes.posTemplates(locale) as Route} className={buttonVariants({ variant: "secondary" })}>
              <Wand2 className="size-4" />
              {t("templateButton")}
            </Link>
            <Link href={appRoutes.posRegister(locale) as Route} className={buttonVariants()}>
              <ShoppingCart className="size-4" />
              {t("startButton")}
            </Link>
          </div>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>{t("startTitle")}</CardTitle>
<CardDescription>{t("startDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {terminals.length === 0 ? (
            <EmptyState
              icon={<MonitorCog />}
              title={t("noTerminalTitle")}
              description={t("noTerminalDescription")}
              action={
                <Link href={appRoutes.newPosTerminal(locale) as Route} className={buttonVariants()}>
                  {t("createTerminal")}
                </Link>
              }
            />
          ) : (
            <TerminalLauncher locale={locale} terminals={terminals} />
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.key} href={buildLocalePath(locale, card.href) as Route} className="block rounded-lg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
              <Card className="h-full transition-colors hover:border-primary/40 hover:bg-muted/40">
                <CardHeader>
                  <div className="mb-3 flex size-10 items-center justify-center rounded-md bg-accent text-accent-foreground">
                    <Icon className="size-5" />
                  </div>
                  <CardTitle>{t(`cards.${card.key}.title`)}</CardTitle>
                  <CardDescription>{t(`cards.${card.key}.description`)}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
