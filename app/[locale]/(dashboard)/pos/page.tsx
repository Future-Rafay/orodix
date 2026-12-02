import type { Route } from "next";
import Link from "next/link";
import { BarChart3, LayoutDashboard, MonitorCog, Play, Settings, ShoppingCart, Wand2 } from "lucide-react";

import { ContextHelpLink } from "@/components/help/context-help-link";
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
  {
    title: "Start POS Register",
    description: "Choose a terminal, open the session if required, and start selling.",
    href: "/pos/register",
    icon: Play,
  },
  {
    title: "Manage Terminals",
    description: "Configure branch assignment, layout assignment, sessions, and device placeholders.",
    href: "/pos/terminals",
    icon: MonitorCog,
  },
  {
    title: "Design POS Layouts",
    description: "Maintain touch-friendly tabs, product tiles, categories, collections, and actions.",
    href: "/pos/layouts",
    icon: LayoutDashboard,
  },
  {
    title: "Start from Business Template",
    description: "Create ready-to-edit categories, groups, POS layouts, and restaurant tables.",
    href: "/pos/templates",
    icon: Wand2,
  },
  {
    title: "POS Settings",
    description: "Review terminal configuration and browser-based hardware readiness.",
    href: "/pos/settings",
    icon: Settings,
  },
  {
    title: "Sales History",
    description: "Review POS sale reporting and receipts from the shared sales backend.",
    href: "/reports/sales",
    icon: BarChart3,
  },
];

export default async function PosPage({ params }: PosPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const tenantContext = await requireCurrentTenantContext(locale);
  const terminals = await getPosTerminalManagementEntries(tenantContext.currentTenant.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Point of Sale"
        description="Configure a browser terminal, assign its branch and layout, open the register session if required, and begin selling."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ContextHelpLink locale={locale} articleSlug="use-pos" />
            <Link href={appRoutes.posTemplates(locale) as Route} className={buttonVariants({ variant: "secondary" })}>
              <Wand2 className="size-4" />
              Start from business template
            </Link>
            <Link href={appRoutes.posRegister(locale) as Route} className={buttonVariants()}>
              <ShoppingCart className="size-4" />
              Start POS
            </Link>
          </div>
        }
      />

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>Start POS</CardTitle>
          <CardDescription>
            POS works in the browser on desktop, tablet, and touchscreen. It can be installed later as a PWA or wrapped later with a local printer and cash drawer bridge.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {terminals.length === 0 ? (
            <div className="flex flex-col gap-4 rounded-2xl bg-[var(--muted)] p-4 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="font-semibold">Create a POS terminal before starting sales.</div>
                <div className="text-sm text-[var(--muted-foreground)]">
                  A terminal defines the branch, layout, session policy, and browser device settings.
                </div>
              </div>
              <Link href={appRoutes.newPosTerminal(locale) as Route} className={buttonVariants()}>
                Create Terminal
              </Link>
            </div>
          ) : (
            <TerminalLauncher locale={locale} terminals={terminals} />
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.href} href={buildLocalePath(locale, card.href) as Route} className="block">
              <Card className="h-full border-white/70 bg-white/88 transition-shadow hover:shadow-panel">
                <CardHeader>
                  <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-[var(--muted)]">
                    <Icon className="size-5" />
                  </div>
                  <CardTitle>{card.title}</CardTitle>
                  <CardDescription>{card.description}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
