import { getRequestConfig } from "next-intl/server";

import { defaultLocale, isLocale, type Locale } from "@/lib/i18n";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  let locale: Locale = defaultLocale;

  if (requested && isLocale(requested)) {
    locale = requested;
  }

  const [
    commonMessages,
    navigationMessages,
    authMessages,
    itemsMessages,
    customersMessages,
    invoicesMessages,
    baseMessages,
    catalogMessages,
    salesMessages,
    operationsMessages,
  ] = await Promise.all([
    import(`../messages/common.${locale}.json`),
    import(`../messages/navigation.${locale}.json`),
    import(`../messages/auth.${locale}.json`),
    import(`../messages/items.${locale}.json`),
    import(`../messages/customers.${locale}.json`),
    import(`../messages/invoices.${locale}.json`),
    import(`../messages/${locale}.json`),
    import(`../messages/catalog.${locale}.json`),
    import(`../messages/sales.${locale}.json`),
    import(`../messages/operations.${locale}.json`),
  ]);

  return {
    locale,
    messages: {
      ...commonMessages.default,
      ...navigationMessages.default,
      ...authMessages.default,
      ...itemsMessages.default,
      ...customersMessages.default,
      ...invoicesMessages.default,
      ...baseMessages.default,
      ...catalogMessages.default,
      ...salesMessages.default,
      ...operationsMessages.default,
    },
  };
});
