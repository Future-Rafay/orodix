import type { Route } from "next";
import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { buttonVariants } from "@/components/ui/button";
import { logoutAction } from "@/features/auth/actions/auth-actions";
import type { marketingContent } from "@/features/marketing/content";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";

type PublicSiteHeaderProps = {
  locale: Locale;
  nav: (typeof marketingContent)[Locale]["nav"];
  isAuthenticated: boolean;
};

export function PublicSiteHeader({ locale, nav, isAuthenticated }: PublicSiteHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card px-4 py-4 surface-blur">
      <nav className="mx-auto flex max-w-7xl items-center justify-between gap-4">
        <Link href={buildLocalePath(locale, "/") as Route} aria-label="Orodix">
          <Logo />
        </Link>

        <div className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
          <Link href={buildLocalePath(locale, "/features") as Route}>{nav.features}</Link>
          <Link href={buildLocalePath(locale, "/pricing") as Route}>{nav.pricing}</Link>
          <Link href={buildLocalePath(locale, "/help") as Route}>{nav.help}</Link>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <LocaleSwitcher />
          </div>
          {isAuthenticated ? (
            <>
              <Link href={buildLocalePath(locale, "/dashboard") as Route} className={buttonVariants()}>
                {nav.dashboard}
              </Link>
              <form action={logoutAction} className="hidden sm:block">
                <button type="submit" className={buttonVariants({ variant: "ghost" })}>
                  {nav.logout}
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href={buildLocalePath(locale, "/login") as Route} className={buttonVariants({ variant: "ghost" })}>
                {nav.login}
              </Link>
              <Link href={buildLocalePath(locale, "/register") as Route} className={buttonVariants()}>
                {nav.signup}
              </Link>
            </>
          )}
        </div>
      </nav>
      <div className="mx-auto mt-3 flex max-w-7xl items-center gap-4 overflow-x-auto text-sm font-medium text-muted-foreground md:hidden">
        <Link href={buildLocalePath(locale, "/features") as Route} className="py-2">{nav.features}</Link>
        <Link href={buildLocalePath(locale, "/pricing") as Route} className="py-2">{nav.pricing}</Link>
        <Link href={buildLocalePath(locale, "/help") as Route} className="py-2">{nav.help}</Link>
        <div className="ml-auto sm:hidden">
          <LocaleSwitcher />
        </div>
      </div>
    </header>
  );
}
