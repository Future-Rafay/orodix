import type {
  CatalogCategoryRecord,
  ItemRecord,
  TaxProfileRecord,
} from "@/features/catalog/types";
import type { PosBehaviorMetadata } from "@/features/pos/behavior-runtime";
import type { PosPaymentInput } from "@/features/pos/types";
import type { Locale } from "@/lib/i18n";

export type PosRuntimeCartLine = {
  itemId: string;
  quantity: number;
  manualUnitPrice?: boolean;
  unitPrice?: string;
  variantId?: string | null;
  variantLabel?: string | null;
  manualDiscount?: boolean;
  discountType: "percent" | "fixed";
  discountValue: string;
  sourceInventoryLocationId?: string | null;
  behaviorMetadata?: PosBehaviorMetadata;
};

export type PosRuntimeCartLineDetail = Omit<
  PosRuntimeCartLine,
  "unitPrice"
> & {
  item: ItemRecord | undefined;
  sku: string;
  displayName: string;
  unit: string;
  unitPrice: number;
  quantity: number;
  discountAmount: number;
  taxProfile: TaxProfileRecord | null;
  taxRate: number;
  trackInventory: boolean;
  itemType: string | null;
  lineSubtotal: number;
  lineTax: number;
  lineTotal: number;
};

export type PosRuntimeTotals = {
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
};

function roundMoney(value: number) {
  return Number(value.toFixed(2));
}

export function getPosRuntimeItemLabel(item: ItemRecord, locale: Locale) {
  return (
    item.name_translations[locale] || item.name_translations.en || item.sku
  );
}

export function addPosItemToCart(params: {
  currentLines: PosRuntimeCartLine[];
  itemId: string;
  defaultLocationId?: string | null;
  unitPrice?: number | string | null;
  variantId?: string | null;
  variantLabel?: string | null;
  quantity?: number;
  behaviorMetadata?: PosBehaviorMetadata;
}) {
  let merged = false;
  const lines = params.currentLines.map((line) => {
    if (
      !merged &&
      line.itemId === params.itemId &&
      (line.variantId ?? null) === (params.variantId ?? null) &&
      String(line.unitPrice ?? "") === String(params.unitPrice ?? "") &&
      JSON.stringify(line.behaviorMetadata ?? {}) ===
        JSON.stringify(params.behaviorMetadata ?? {})
    ) {
      merged = true;
      return { ...line, quantity: line.quantity + (params.quantity ?? 1) };
    }

    return line;
  });

  if (!merged) {
    const nextLine: PosRuntimeCartLine = {
      itemId: params.itemId,
      quantity: params.quantity ?? 1,
      manualUnitPrice: params.unitPrice != null,
      unitPrice: params.unitPrice == null ? undefined : String(params.unitPrice),
      variantId: params.variantId ?? null,
      variantLabel: params.variantLabel ?? null,
      discountType: "fixed",
      discountValue: "0",
      sourceInventoryLocationId: params.defaultLocationId ?? null,
    };

    if (params.behaviorMetadata) {
      nextLine.behaviorMetadata = params.behaviorMetadata;
    }

    lines.push(nextLine);
  }

  return lines;
}

export function searchPosRuntimeItems(
  items: ItemRecord[],
  term: string,
  locale: Locale,
  categories: CatalogCategoryRecord[] = [],
) {
  const normalized = term.trim().toLowerCase();
  if (!normalized) return items;
  const categoryById = new Map(categories.map((category) => [category.id, category]));

  return items.filter((item) => {
    const label = getPosRuntimeItemLabel(item, locale).toLowerCase();
    const category = categoryById.get(item.category_id);
    const subcategory = item.subcategory_id
      ? categoryById.get(item.subcategory_id)
      : null;
    const categoryLabel = category
      ? (category.name_translations[locale] ||
          category.name_translations.en ||
          category.code).toLowerCase()
      : "";
    const subcategoryLabel = subcategory
      ? (subcategory.name_translations[locale] ||
          subcategory.name_translations.en ||
          subcategory.code).toLowerCase()
      : "";
    return (
      item.sku.toLowerCase().includes(normalized) ||
      (item.barcode ?? "").toLowerCase().includes(normalized) ||
      label.includes(normalized) ||
      categoryLabel.includes(normalized) ||
      subcategoryLabel.includes(normalized)
    );
  });
}

export function filterPosVisibleItems(items: ItemRecord[]) {
  return items.filter(
    (item) =>
      item.is_active !== false &&
      item.allow_sales_pos !== false &&
      item.show_in_pos !== false,
  );
}

export function sortPosRuntimeItems(items: ItemRecord[], locale: Locale) {
  return [...items].sort((first, second) => {
    const pinnedDelta =
      Number(Boolean(second.is_pos_pinned)) - Number(Boolean(first.is_pos_pinned));
    if (pinnedDelta !== 0) return pinnedDelta;

    const favoriteDelta =
      Number(Boolean(second.is_pos_favorite)) -
      Number(Boolean(first.is_pos_favorite));
    if (favoriteDelta !== 0) return favoriteDelta;

    const specialDelta =
      Number(Boolean(second.is_daily_special)) -
      Number(Boolean(first.is_daily_special));
    if (specialDelta !== 0) return specialDelta;

    const firstSort = first.pos_sort_order ?? Number.MAX_SAFE_INTEGER;
    const secondSort = second.pos_sort_order ?? Number.MAX_SAFE_INTEGER;
    if (firstSort !== secondSort) return firstSort - secondSort;

    return getPosRuntimeItemLabel(first, locale).localeCompare(
      getPosRuntimeItemLabel(second, locale),
      locale,
      { sensitivity: "base" },
    );
  });
}

export function findPosRuntimeBarcodeItem(items: ItemRecord[], barcode: string) {
  const term = barcode.trim();
  if (!term) return null;

  return (
    items.find(
      (item) =>
        item.barcode === term ||
        item.sku.toLowerCase() === term.toLowerCase(),
    ) ?? null
  );
}

export function filterPosItemsByCategory(
  items: ItemRecord[],
  categoryId: string | null,
) {
  const visibleItems = filterPosVisibleItems(items);
  if (!categoryId) return visibleItems;
  return visibleItems.filter(
    (item) =>
      item.category_id === categoryId || item.subcategory_id === categoryId,
  );
}

export function filterPosFavoriteItems(items: ItemRecord[]) {
  return filterPosVisibleItems(items).filter((item) => Boolean(item.is_pos_favorite));
}

export function filterPosDailySpecialItems(items: ItemRecord[]) {
  return filterPosVisibleItems(items).filter((item) => Boolean(item.is_daily_special));
}

export function getFastMovingPosItems(items: ItemRecord[], limit = 12) {
  return filterPosVisibleItems(items)
    .filter((item) => Number(item.pos_sales_count ?? 0) > 0)
    .sort(
      (first, second) =>
        Number(second.pos_sales_count ?? 0) - Number(first.pos_sales_count ?? 0),
    )
    .slice(0, limit);
}

export function getRecentlyAddedPosItems(items: ItemRecord[], limit = 12) {
  return filterPosVisibleItems(items)
    .sort(
      (first, second) =>
        new Date(second.created_at).getTime() - new Date(first.created_at).getTime(),
    )
    .slice(0, limit);
}

export function getCategoryProductIndicators(params: {
  items: ItemRecord[];
  categoryId: string;
}) {
  const categoryItems = filterPosItemsByCategory(
    params.items,
    params.categoryId,
  );
  return {
    productCount: categoryItems.length,
    favoriteCount: filterPosFavoriteItems(categoryItems).length,
    specialsCount: filterPosDailySpecialItems(categoryItems).length,
  };
}

export function calculatePosRuntimeCart(params: {
  lines: PosRuntimeCartLine[];
  items: ItemRecord[];
  taxes: TaxProfileRecord[];
  locale: Locale;
}) {
  const itemMap = new Map(params.items.map((item) => [item.id, item]));
  const taxMap = new Map(params.taxes.map((tax) => [tax.id, tax]));

  const detailedLines: PosRuntimeCartLineDetail[] = params.lines.map((line) => {
    const item = itemMap.get(line.itemId);
    const taxProfile = item?.tax_profile_id
      ? (taxMap.get(item.tax_profile_id) ?? null)
      : null;
    const unitPrice = Number(line.unitPrice || item?.base_price || 0);
    const quantity = Number(line.quantity || 0);
    const gross = roundMoney(quantity * unitPrice);
    const discountAmount = roundMoney(
      line.discountType === "percent"
        ? gross * (Number(line.discountValue || 0) / 100)
        : Math.min(Number(line.discountValue || 0), gross),
    );
    const discounted = roundMoney(Math.max(gross - discountAmount, 0));
    const taxRate = Number(taxProfile?.rate_percent ?? 0);
    const taxMode = taxProfile?.mode ?? "exclusive";
    const lineSubtotal =
      taxMode === "inclusive"
        ? roundMoney(discounted / (1 + taxRate / 100))
        : discounted;
    const lineTax =
      taxMode === "inclusive"
        ? roundMoney(discounted - lineSubtotal)
        : roundMoney(lineSubtotal * (taxRate / 100));
    const lineTotal =
      taxMode === "inclusive" ? discounted : roundMoney(lineSubtotal + lineTax);

    return {
      ...line,
      item,
      sku: item?.sku ?? line.itemId,
      displayName: item ? getPosRuntimeItemLabel(item, params.locale) : line.itemId,
      unit: item?.unit_of_measure ?? "",
      unitPrice,
      quantity,
      discountAmount,
      taxProfile,
      taxRate,
      trackInventory: Boolean(item?.track_inventory),
      itemType: item?.item_type ?? null,
      lineSubtotal,
      lineTax,
      lineTotal,
    };
  });

  const totals = detailedLines.reduce<PosRuntimeTotals>(
    (summary, line) => ({
      subtotal: roundMoney(summary.subtotal + line.lineSubtotal),
      discount: roundMoney(summary.discount + line.discountAmount),
      tax: roundMoney(summary.tax + line.lineTax),
      total: roundMoney(summary.total + line.lineTotal),
    }),
    { subtotal: 0, discount: 0, tax: 0, total: 0 },
  );

  return { detailedLines, totals };
}

export function validateSinglePosPayment(params: {
  payment: PosPaymentInput;
  total: number;
}) {
  const total = roundMoney(params.total);
  const amount = roundMoney(Number(params.payment.amount || 0));
  const tendered = roundMoney(
    Number(params.payment.tenderedAmount ?? params.payment.amount ?? 0),
  );

  if (total <= 0) return { valid: false as const, reason: "empty-total" };

  if (params.payment.method === "cash") {
    if (tendered < total) {
      return { valid: false as const, reason: "insufficient-payment" };
    }

    return {
      valid: true as const,
      paid: total,
      tendered,
      changeDue: roundMoney(tendered - total),
    };
  }

  if (amount !== total || tendered !== total) {
    return { valid: false as const, reason: "exact-payment-required" };
  }

  return { valid: true as const, paid: total, tendered, changeDue: 0 };
}

export function buildCashDrawerInstruction(
  config: Record<string, unknown> | null | undefined,
) {
  if (config?.local_bridge_enabled) {
    return { mode: "local_bridge_later" as const };
  }

  if (config?.printer_kick_supported) {
    return { mode: "printer_kick_placeholder" as const };
  }

  return { mode: "browser_notice" as const };
}

export function shouldOpenCashDrawerOnCashSale(
  config: Record<string, unknown> | null | undefined,
) {
  return Boolean(config?.cash_drawer_enabled && config?.open_on_cash_sale);
}

export function requiresManualDrawerReason(
  config: Record<string, unknown> | null | undefined,
) {
  return Boolean(config?.manual_open_requires_reason);
}

export function calculateMaxReturnable(params: {
  quantitySold: number;
  quantityAlreadyReturned: number;
}) {
  return Math.max(
    Number(params.quantitySold || 0) -
      Number(params.quantityAlreadyReturned || 0),
    0,
  );
}

export function validateReturnQuantity(params: {
  requestedQuantity: number;
  maxReturnable: number;
}) {
  if (params.requestedQuantity <= 0) {
    return { valid: false as const, reason: "return-quantity-required" };
  }

  if (params.requestedQuantity > params.maxReturnable) {
    return { valid: false as const, reason: "return-quantity-exceeds-sold" };
  }

  return { valid: true as const };
}

export function shouldRestockSellable(condition: string) {
  return condition === "sellable";
}

export function requiresManagerOverrideForSensitivePosAction(params: {
  role: string;
  action:
    | "cash_refund"
    | "cancel_held_sale"
    | "manual_price_override"
    | "high_discount"
    | "manual_drawer_open";
}) {
  const normalized =
    params.role === "store_manager"
      ? "manager"
      : params.role === "cashier"
        ? "staff"
        : params.role;

  if (["owner", "admin", "manager"].includes(normalized)) return false;

  return true;
}
