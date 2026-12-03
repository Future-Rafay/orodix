"use client";

import type { Route } from "next";
import Link from "next/link";
import { Building2, ChevronDown, HelpCircle, MenuSquare } from "lucide-react";
import { useTranslations } from "next-intl";

import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { UserMenuShell } from "@/components/layout/user-menu-shell";
import { Button } from "@/components/ui/button";
import { useCurrentTenant } from "@/features/tenant/components/current-tenant-provider";
import { buildLocalePath } from "@/lib/auth/paths";
import { appRoutes } from "@/lib/routes";
import type { Locale } from "@/lib/i18n";

type TopBarProps = {
  locale: Locale;
  onOpenMenu?: () => void;
};

export function TopBar({ locale, onOpenMenu }: TopBarProps) {
  const t = useTranslations("Shell");
  const { currentBranch, currentTenant } = useCurrentTenant();

  return (
    <header className="no-print sticky top-0 z-20 border-b border-white/65 bg-[var(--topbar)] px-4 py-4 surface-blur md:px-8">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label={t("openMenu")}
            className="flex size-11 shrink-0 items-center justify-center rounded-2xl border bg-white/80 md:hidden"
          >
            <MenuSquare className="size-5 text-[var(--muted-foreground)]" />
          </button>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
              {t("workspace")}
            </p>
            <Link
              href={appRoutes.dashboard(locale) as Route}
              className="block truncate text-lg font-semibold tracking-tight"
            >
              {currentTenant?.name ?? t("workspaceName")}
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={buildLocalePath(locale, "/help") as Route}
            className="inline-flex size-10 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-white text-[var(--foreground)] hover:bg-[var(--muted)]"
            aria-label="Help"
          >
            <HelpCircle className="size-4" />
          </Link>
          <LocaleSwitcher />
          <Button variant="outline" size="sm" className="hidden gap-2 md:inline-flex">
            <Building2 className="size-4" />
            {currentTenant?.name ?? t("tenant")}
            <ChevronDown className="size-4" />
          </Button>
          <Button variant="outline" size="sm" className="hidden gap-2 md:inline-flex">
            <Building2 className="size-4" />
            {currentBranch?.name ?? t("branch")}
            <ChevronDown className="size-4" />
          </Button>
          <UserMenuShell />
        </div>
      </div>
    </header>
  );
}
