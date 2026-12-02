import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type AuthLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function AuthLayout({ children, params }: AuthLayoutProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("AuthLayout");

  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-10">
      <div className="w-full max-w-5xl rounded-[28px] border border-white/70 bg-white/85 p-4 shadow-panel surface-blur md:grid md:grid-cols-[1.2fr_0.8fr] md:p-6">
        <div className="hidden rounded-[22px] bg-[linear-gradient(135deg,#0f6fda_0%,#084a92_55%,#062d60_100%)] p-10 text-white md:flex md:flex-col md:justify-between">
          <div className="space-y-4">
            <span className="inline-flex w-fit rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em]">
              {t("eyebrow")}
            </span>
            <h1 className="max-w-md text-4xl font-semibold tracking-tight">
              {t("title")}
            </h1>
            <p className="max-w-md text-sm leading-7 text-blue-50/88">
              {t("description")}
            </p>
          </div>
          <div className="grid gap-3 text-sm text-blue-50/88">
            <div className="rounded-2xl border border-white/16 bg-white/10 p-4">{t("panelOne")}</div>
            <div className="rounded-2xl border border-white/16 bg-white/10 p-4">{t("panelTwo")}</div>
          </div>
        </div>
        <div className="space-y-5 p-4 md:p-8">
          <div className="flex items-center justify-end gap-4 text-sm text-[var(--muted-foreground)]">
            <Link href={buildLocalePath(locale, "/login") as Route} className="font-medium hover:text-[var(--foreground)]">
              {t("links.login")}
            </Link>
            <Link
              href={buildLocalePath(locale, "/register") as Route}
              className="font-medium hover:text-[var(--foreground)]"
            >
              {t("links.register")}
            </Link>
          </div>
          <div className="flex items-center justify-center">{children}</div>
        </div>
      </div>
    </div>
  );
}
