"use client";

import type { Route } from "next";
import Link from "next/link";
import { ChevronRight, HelpCircle, Menu, Search } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { UserMenuShell } from "@/components/layout/user-menu-shell";
import { Button } from "@/components/ui/button";
import { buildLocalePath, getPathnameWithoutLocale } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";
import { findActiveNavItem } from "@/lib/navigation";
import { withLocale } from "@/lib/routes";

type TopBarProps = {
  locale: Locale;
  onOpenMenu: () => void;
  onOpenSearch: () => void;
};

export function TopBar({ locale, onOpenMenu, onOpenSearch }: TopBarProps) {
  const t = useTranslations();
  const pathname = usePathname();
  const active = findActiveNavItem(getPathnameWithoutLocale(pathname));

  return (
    <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-card px-3 md:px-6">
      <Button variant="ghost" size="icon" onClick={onOpenMenu} aria-label={t("Shell.openMenu")} className="lg:hidden">
        <Menu className="size-5" />
      </Button>

      <nav aria-label={t("Shell.breadcrumb")} className="min-w-0 flex-1">
        {active ? (
          <ol className="flex min-w-0 items-center gap-1.5 text-sm">
            {/* Skip the group when it only repeats the page name (Customers › Customers). */}
            {t(active.group.labelKey) !== t(active.item.labelKey) ? (
              <>
                <li className="hidden shrink-0 text-muted-foreground sm:block">{t(active.group.labelKey)}</li>
                <li aria-hidden className="hidden text-muted-foreground sm:block">
                  <ChevronRight className="size-3.5" />
                </li>
              </>
            ) : null}
            <li className="min-w-0 truncate font-medium">
              <Link href={withLocale(locale, active.item.href) as Route} aria-current="page">
                {t(active.item.labelKey)}
              </Link>
            </li>
          </ol>
        ) : null}
      </nav>

      <Button
        variant="outline"
        size="sm"
        onClick={onOpenSearch}
        aria-label={t("Shell.search")}
        className="w-9 px-0 text-muted-foreground md:w-56 md:justify-start md:px-3"
      >
        <Search />
        <span className="hidden flex-1 text-left font-normal md:inline">{t("Shell.search")}</span>
        <kbd className="hidden rounded-sm border border-border bg-muted px-1.5 font-sans text-[11px] md:inline">Ctrl K</kbd>
      </Button>
      <Button variant="ghost" size="icon" asChild>
        <Link href={buildLocalePath(locale, "/help") as Route} aria-label={t("Shell.help")}>
          <HelpCircle className="text-muted-foreground" />
        </Link>
      </Button>
      <LocaleSwitcher />
      <UserMenuShell />
    </header>
  );
}
