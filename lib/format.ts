import type { Locale } from "@/lib/i18n";

export function formatCurrency(value: number, locale: Locale, currency: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatNumber(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDate(value: Date | string, locale: Locale) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
  }).format(typeof value === "string" ? new Date(value) : value);
}
