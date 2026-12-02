"use client";

import type { PropsWithChildren } from "react";

import { SidebarNav } from "@/components/layout/sidebar-nav";
import { TopBar } from "@/components/layout/top-bar";
import { CurrentTenantProvider } from "@/features/tenant/components/current-tenant-provider";
import type { CurrentTenantContextValue } from "@/features/tenant/types";
import type { Locale } from "@/lib/i18n";

type AppShellProps = PropsWithChildren<{
  locale: Locale;
  tenantContext: CurrentTenantContextValue;
}>;

export function AppShell({ children, locale, tenantContext }: AppShellProps) {
  return (
    <CurrentTenantProvider value={tenantContext}>
      <div className="min-h-screen">
        <div className="mx-auto grid min-h-screen max-w-[1680px] md:grid-cols-[292px_1fr]">
          <aside className="no-print hidden border-r border-white/70 bg-[var(--sidebar)] px-5 py-5 surface-blur md:block">
            <SidebarNav locale={locale} />
          </aside>
          <div className="min-w-0">
            <TopBar locale={locale} />
            <main className="px-4 pb-8 pt-6 print:px-0 print:py-0 md:px-8">
              <div className="mx-auto max-w-7xl print:max-w-none">{children}</div>
            </main>
          </div>
        </div>
      </div>
    </CurrentTenantProvider>
  );
}
