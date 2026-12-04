"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type PropsWithChildren } from "react";

import { CommandMenu } from "@/components/layout/command-menu";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { TopBar } from "@/components/layout/top-bar";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { CurrentTenantProvider } from "@/features/tenant/components/current-tenant-provider";
import type { CurrentTenantContextValue } from "@/features/tenant/types";
import type { Locale } from "@/lib/i18n";

type AppShellProps = PropsWithChildren<{
  locale: Locale;
  tenantContext: CurrentTenantContextValue;
}>;

/**
 * Admin frame: fixed sidebar from lg (1024px), a slide-in drawer below it,
 * one sticky top bar, and one content width for every page.
 */
export function AppShell({ children, locale, tenantContext }: AppShellProps) {
  const t = useTranslations("Shell");
  const pathname = usePathname();
  // The drawer stays open only on the page it was opened on, so navigating closes it.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <CurrentTenantProvider value={tenantContext}>
      <div className="min-h-dvh lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
        <aside className="no-print sticky top-0 hidden h-dvh border-r border-border bg-sidebar lg:block">
          <SidebarNav locale={locale} />
        </aside>
        <div className="min-w-0">
          <TopBar locale={locale} onOpenMenu={() => setMenuOpenOn(pathname)} onOpenSearch={() => setSearchOpen(true)} />
          <main className="px-4 pt-6 pb-10 print:p-0 md:px-6 lg:px-8">
            <div className="mx-auto max-w-7xl print:max-w-none">{children}</div>
          </main>
        </div>
      </div>

      <Sheet open={menuOpenOn === pathname} onOpenChange={(open) => setMenuOpenOn(open ? pathname : null)}>
        <SheetContent side="left" className="gap-0 p-0 lg:hidden">
          <SheetTitle className="sr-only">{t("mainNavigation")}</SheetTitle>
          <SheetDescription className="sr-only">{t("openMenu")}</SheetDescription>
          <SidebarNav locale={locale} />
        </SheetContent>
      </Sheet>
      <CommandMenu locale={locale} open={searchOpen} onOpenChange={setSearchOpen} />
    </CurrentTenantProvider>
  );
}
