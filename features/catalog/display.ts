import type { ItemRecord } from "@/features/catalog/types";
import type { Locale } from "@/lib/i18n";

type TranslationMap = Partial<Record<Locale, string | null>> & Record<string, string | null | undefined>;
type ItemDisplayRecord = Pick<ItemRecord, "sku" | "name_translations"> & {
  description_translations?: ItemRecord["description_translations"];
};

export function getLocalizedText(translations: TranslationMap | null | undefined, locale: Locale, fallback = "") {
  return (
    translations?.[locale]?.trim() ||
    translations?.en?.trim() ||
    translations?.de?.trim() ||
    translations?.fr?.trim() ||
    fallback
  );
}

export function getItemDisplayName(item: ItemDisplayRecord, locale: Locale) {
  return getLocalizedText(item.name_translations, locale, item.sku);
}

export function getItemInvoiceDescription(item: ItemDisplayRecord, locale: Locale) {
  return getLocalizedText(item.description_translations, locale, getItemDisplayName(item, locale));
}

export function getItemSearchScore(item: ItemRecord, locale: Locale, term: string) {
  const normalized = term.trim().toLowerCase();

  if (!normalized) {
    return 0;
  }

  const names = [
    item.name_translations[locale],
    item.name_translations.en,
    item.name_translations.de,
    item.name_translations.fr,
    item.description_translations?.[locale],
    item.description_translations?.en,
    item.description_translations?.de,
    item.description_translations?.fr,
  ].filter((value): value is string => Boolean(value?.trim()));
  const candidates = [item.sku, item.barcode ?? "", ...names].map((value) => value.toLowerCase());

  if (candidates.some((value) => value === normalized)) {
    return 0;
  }

  if (candidates.some((value) => value.startsWith(normalized))) {
    return 1;
  }

  if (candidates.some((value) => value.includes(normalized))) {
    return 2;
  }

  return 3;
}
