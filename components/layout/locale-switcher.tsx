"use client";

import type { Route } from "next";
import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";

import { locales, type Locale } from "@/lib/i18n";

function replaceLocale(pathname: string, locale: Locale) {
  const segments = pathname.split("/");

  if (segments.length > 1 && locales.includes(segments[1] as Locale)) {
    segments[1] = locale;
    return segments.join("/") || "/";
  }

  return `/${locale}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
}

export function LocaleSwitcher() {
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("LocaleSwitcher");
  const [isPending, startTransition] = useTransition();

  return (
    <label className="flex items-center gap-2 rounded-xl border bg-white px-3 py-2 text-sm text-[var(--foreground)]">
      <Languages className="size-4 text-[var(--muted-foreground)]" />
      <span className="sr-only">{t("label")}</span>
      <select
        className="bg-transparent outline-none"
        defaultValue={locale}
        disabled={isPending}
        onChange={(event) => {
          const nextLocale = event.target.value as Locale;

          startTransition(() => {
            router.replace(replaceLocale(pathname, nextLocale) as Route);
          });
        }}
      >
        {locales.map((entry) => (
          <option key={entry} value={entry}>
            {t(`options.${entry}`)}
          </option>
        ))}
      </select>
    </label>
  );
}
