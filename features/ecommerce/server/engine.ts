import { resolvePrice } from "@/features/pricing/resolver";
import { calculateInvoiceLine } from "@/features/invoices/server/engine";
import type { ItemRecord, TaxProfileRecord } from "@/features/catalog/types";
import type { Locale } from "@/lib/i18n";
import type {
  EcommerceResolvedLine,
  NamedTranslations,
  StorefrontTranslationBundle,
  StorefrontPublicationRecord,
} from "@/features/ecommerce/types";

function takeTranslation(translations: NamedTranslations | null | undefined, locale: Locale) {
  return translations?.[locale] ?? "";
}

function roundMoney(value: number) {
  return Number(value.toFixed(2));
}

export function resolveStorefrontText(bundle: StorefrontTranslationBundle) {
  const storefront = bundle.storefrontTranslation ?? null;
  const shared = bundle.sharedItemTranslation ?? null;
  const fallback = bundle.fallbackItemTranslation ?? null;

  return {
    title:
      storefront?.title?.trim() ||
      shared?.title?.trim() ||
      fallback?.title?.trim() ||
      "",
    shortDescription:
      storefront?.short_description?.trim() ||
      shared?.short_description?.trim() ||
      fallback?.short_description?.trim() ||
      "",
    longDescription:
      storefront?.long_description?.trim() ||
      shared?.long_description?.trim() ||
      fallback?.long_description?.trim() ||
      "",
    seoTitle: storefront?.seo_title?.trim() || storefront?.title?.trim() || shared?.title?.trim() || fallback?.title?.trim() || "",
    seoDescription:
      storefront?.seo_description?.trim() ||
      storefront?.short_description?.trim() ||
      shared?.short_description?.trim() ||
      fallback?.short_description?.trim() ||
      "",
    slug: storefront?.slug?.trim() || "",
    heroImagePath: storefront?.hero_image_path ?? null,
    badgeLabel: storefront?.badge_label?.trim() || null,
  };
}

export function isPublicationCurrentlyVisible(publication: Pick<StorefrontPublicationRecord, "status" | "is_visible" | "available_from" | "available_to">, now = new Date()) {
  if (publication.status !== "published" || !publication.is_visible) {
    return false;
  }

  if (publication.available_from && new Date(publication.available_from) > now) {
    return false;
  }

  if (publication.available_to && new Date(publication.available_to) < now) {
    return false;
  }

  return true;
}

// The same item can sit on more than one cart line: stock must cover the total, not each line alone.
export function sumQuantityByItem(lines: Array<{ itemId: string; quantity: number }>) {
  const totals = new Map<string, number>();
  for (const line of lines) totals.set(line.itemId, (totals.get(line.itemId) ?? 0) + line.quantity);
  return totals;
}

export function isStorefrontItemPurchasable(params: {
  publication: Pick<StorefrontPublicationRecord, "status" | "is_visible" | "available_from" | "available_to">;
  item: Pick<ItemRecord, "is_active"> & { allow_sales_ecommerce?: boolean | null };
  inStock?: boolean;
  allowBackorder?: boolean;
  now?: Date;
}) {
  if (!isPublicationCurrentlyVisible(params.publication, params.now)) {
    return false;
  }

  if (!params.item.is_active) {
    return false;
  }

  if (params.item.allow_sales_ecommerce === false) {
    return false;
  }

  if (params.inStock === false && !params.allowBackorder) {
    return false;
  }

  return true;
}

export function buildCartPreview(params: { unitPrice: number; quantity: number; taxRate: number; taxMode?: TaxProfileRecord["mode"] }) {
  const quantity = Number(params.quantity.toFixed(3));
  const unitPrice = roundMoney(params.unitPrice);
  const line = calculateInvoiceLine({
    itemId: null,
    description: "Cart line",
    quantity,
    unitSnapshot: "unit",
    unitPrice,
    discountType: "fixed",
    discountValue: 0,
    taxProfileId: "",
    taxRate: params.taxRate,
    taxMode: params.taxMode ?? "exclusive",
  });

  return {
    quantity,
    unitPrice,
    lineSubtotal: line.lineSubtotal,
    lineTaxAmount: line.lineTaxAmount,
    lineTotal: line.lineTotal,
  };
}

export function buildAvailabilityLabel(params: { inStock: boolean; allowBackorder?: boolean; locale: Locale }) {
  if (params.inStock) {
    return params.locale === "de" ? "Verfuegbar" : params.locale === "fr" ? "Disponible" : "Available";
  }

  if (params.allowBackorder) {
    return params.locale === "de" ? "Vorbestellung" : params.locale === "fr" ? "Precommande" : "Backorder";
  }

  return params.locale === "de" ? "Nicht verfuegbar" : params.locale === "fr" ? "Indisponible" : "Unavailable";
}

export function getCatalogText(item: ItemRecord, locale: Locale, defaultLocale: Locale) {
  return {
    title: takeTranslation(item.name_translations, locale) || takeTranslation(item.name_translations, defaultLocale),
    shortDescription:
      takeTranslation(item.description_translations ?? undefined, locale) ||
      takeTranslation(item.description_translations ?? undefined, defaultLocale),
    fallbackTitle: takeTranslation(item.name_translations, defaultLocale),
    fallbackDescription: takeTranslation(item.description_translations ?? undefined, defaultLocale),
  };
}

export function resolveEcommerceLine(params: {
  publicationId: string;
  item: ItemRecord;
  taxProfile: TaxProfileRecord;
  locale: Locale;
  defaultLocale: Locale;
  quantity: number;
}) {
  const text = getCatalogText(params.item, params.locale, params.defaultLocale);
  const pricing = resolvePrice({
    basePrice: Number(params.item.base_price),
    fixedPrices: [],
    discountRules: [],
  });
  const preview = buildCartPreview({
    unitPrice: pricing.finalPrice,
    quantity: params.quantity,
    taxRate: Number(params.taxProfile.rate_percent),
    taxMode: params.taxProfile.mode,
  });

  return {
    publicationId: params.publicationId,
    itemId: params.item.id,
    slug: "",
    description: text.title || params.item.sku,
    quantity: preview.quantity,
    unitSnapshot: params.item.unit_of_measure,
    unitPrice: pricing.finalPrice,
    discountType: "fixed" as const,
    discountValue: 0,
    taxProfileId: params.taxProfile.id,
    taxRate: Number(params.taxProfile.rate_percent),
    lineSubtotal: preview.lineSubtotal,
    lineDiscountAmount: 0,
    lineTaxAmount: preview.lineTaxAmount,
    lineTotal: preview.lineTotal,
    metadata: {
      track_inventory: params.item.track_inventory,
      price_source: pricing.source,
    },
  } satisfies EcommerceResolvedLine;
}

export function summarizeResolvedLines(lines: EcommerceResolvedLine[]) {
  return lines.reduce(
    (summary, line) => {
      summary.subtotal = Number((summary.subtotal + line.lineSubtotal).toFixed(2));
      summary.discount = Number((summary.discount + line.lineDiscountAmount).toFixed(2));
      summary.tax = Number((summary.tax + line.lineTaxAmount).toFixed(2));
      summary.total = Number((summary.total + line.lineTotal).toFixed(2));
      summary.itemCount += line.quantity;
      return summary;
    },
    { subtotal: 0, discount: 0, tax: 0, total: 0, itemCount: 0 },
  );
}
