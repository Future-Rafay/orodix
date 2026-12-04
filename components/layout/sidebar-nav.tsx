"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

import { Logo } from "@/components/brand/logo";
import { navIcons } from "@/components/layout/nav-icons";
import { useCurrentTenant } from "@/features/tenant/components/current-tenant-provider";
import { getPathnameWithoutLocale } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";
import { findActiveNavItem, navigationGroups } from "@/lib/navigation";
import { withLocale } from "@/lib/routes";
import { cn } from "@/lib/utils";

type SidebarNavProps = {
  locale: Locale;
};

export function SidebarNav({ locale }: SidebarNavProps) {
  const pathname = usePathname();
  const t = useTranslations();
  const { currentTenant, currentBranch } = useCurrentTenant();
  const activeHref = findActiveNavItem(getPathnameWithoutLocale(pathname))?.item.href;

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-3 px-4 pt-4 pb-3">
        <Link href={withLocale(locale, "/dashboard") as Route} aria-label="Orodix" className="inline-flex">
          <Logo />
        </Link>
        {currentTenant ? (
          <div className="min-w-0 rounded-md border border-border bg-muted/50 px-3 py-2">
            <p className="truncate text-sm font-medium">{currentTenant.name}</p>
            {currentBranch ? <p className="truncate text-xs text-muted-foreground">{currentBranch.name}</p> : null}
          </div>
        ) : null}
      </div>

      <nav aria-label={t("Shell.mainNavigation")} className="scrollbar-thin flex-1 space-y-4 overflow-y-auto px-3 pb-6">
        {navigationGroups.map((group) => (
          <div key={group.key} className="space-y-0.5">
            <p className="px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground">{t(group.labelKey)}</p>
            {group.items.map((item) => {
              const Icon = navIcons[item.icon];
              const isActive = item.href === activeHref;

              return (
                <Link
                  key={item.href}
                  href={withLocale(locale, item.href) as Route}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center gap-3 rounded-md px-3 text-sm transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
                    isActive
                      ? "bg-accent font-medium text-accent-foreground"
                      : "text-foreground/80 hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon className={cn("size-4 shrink-0", isActive ? "text-primary" : "text-muted-foreground")} />
                  <span className="min-w-0 flex-1 truncate">{t(item.labelKey)}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );
}
