import { getRequestConfig } from "next-intl/server";

import { defaultLocale, isLocale, type Locale } from "@/lib/i18n";

type Messages = Record<string, unknown>;

const isObject = (value: unknown): value is Messages => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Later files win on the same key, as before, but nested namespaces are merged instead of replaced:
 * a shallow spread let the base file drop whole sections (e.g. Navigation.operations in de/fr).
 */
export function mergeMessages(...sources: Messages[]): Messages {
  const result: Messages = {};
  for (const source of sources) {
    for (const [key, value] of Object.entries(source)) {
      result[key] = isObject(value) && isObject(result[key]) ? mergeMessages(result[key] as Messages, value) : value;
    }
  }
  return result;
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  let locale: Locale = defaultLocale;

  if (requested && isLocale(requested)) {
    locale = requested;
  }

  const sources = await Promise.all([
    import(`../messages/common.${locale}.json`),
    import(`../messages/navigation.${locale}.json`),
    import(`../messages/auth.${locale}.json`),
    import(`../messages/items.${locale}.json`),
    import(`../messages/customers.${locale}.json`),
    import(`../messages/invoices.${locale}.json`),
    import(`../messages/${locale}.json`),
    import(`../messages/catalog.${locale}.json`),
    import(`../messages/sales.${locale}.json`),
    import(`../messages/reports.${locale}.json`),
    import(`../messages/operations.${locale}.json`),
    import(`../messages/email-marketing.${locale}.json`),
    import(`../messages/ecommerce.${locale}.json`),
    import(`../messages/pos.${locale}.json`),
    import(`../messages/team.${locale}.json`),
  ]);

  return {
    locale,
    messages: mergeMessages(...sources.map((source) => source.default as Messages)),
  };
});
