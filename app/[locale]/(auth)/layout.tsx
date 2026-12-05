import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Logo } from "@/components/brand/logo";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type AuthLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

/** One centered layout for login, register, password reset and onboarding (ui-revamp-plan Phase 6). */
export default async function AuthLayout({ children, params }: AuthLayoutProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("AuthLayout");

  return (
    <div className="flex min-h-dvh flex-col bg-muted/40">
      <header className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href={buildLocalePath(locale, "/") as Route} aria-label="Orodix">
          <Logo />
        </Link>
        <LocaleSwitcher />
      </header>

      <main className="flex flex-1 items-start justify-center px-4 pb-10 pt-4 sm:items-center sm:pt-0">
        {children}
      </main>

      <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 pb-6 text-center text-xs text-muted-foreground">
        <span>{t("title")}</span>
        <span className="flex gap-3">
          <Link href={buildLocalePath(locale, "/login") as Route} className="font-medium hover:text-foreground">
            {t("links.login")}
          </Link>
          <Link href={buildLocalePath(locale, "/register") as Route} className="font-medium hover:text-foreground">
            {t("links.register")}
          </Link>
        </span>
      </footer>
    </div>
  );
}
