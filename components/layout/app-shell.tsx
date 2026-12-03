"use client";

import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState, type PropsWithChildren } from "react";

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
  const t = useTranslations("Shell");
  const pathname = usePathname();
  // The phone menu stays open only on the page it was opened on, so navigating closes it.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuOpen = menuOpenOn === pathname;
  const setMenuOpen = (open: boolean) => setMenuOpenOn(open ? pathname : null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setMenuOpenOn(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <CurrentTenantProvider value={tenantContext}>
      <div className="min-h-screen">
        <div className="mx-auto grid min-h-screen max-w-[1680px] md:grid-cols-[292px_1fr]">
          <aside className="no-print hidden border-r border-white/70 bg-[var(--sidebar)] px-5 py-5 surface-blur md:block">
            <SidebarNav locale={locale} />
          </aside>
          <div className="min-w-0">
            <TopBar locale={locale} onOpenMenu={() => setMenuOpen(true)} />
            <main className="px-4 pb-8 pt-6 print:px-0 print:py-0 md:px-8">
              <div className="mx-auto max-w-7xl print:max-w-none">{children}</div>
            </main>
          </div>
        </div>
      </div>
      {menuOpen ? (
        <div className="no-print fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label={t("openMenu")}>
          <button type="button" className="absolute inset-0 bg-black/30" aria-label={t("closeMenu")} onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[86vw] max-w-[320px] overflow-y-auto border-r border-white/70 bg-[var(--sidebar)] px-5 pb-5 pt-14 shadow-panel">
            <button
              type="button"
              className="absolute right-3 top-3 inline-flex size-10 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-white"
              aria-label={t("closeMenu")}
              onClick={() => setMenuOpen(false)}
            >
              <X className="size-4" />
            </button>
            <SidebarNav locale={locale} />
          </aside>
        </div>
      ) : null}
    </CurrentTenantProvider>
  );
}
