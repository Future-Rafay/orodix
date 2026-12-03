import {
  calculateInvoiceLine,
  calculateInvoiceSummary,
  resolveLineDiscount,
  resolveLinePrice,
} from "@/features/invoices/server/engine";
import type {
  PosDashboardLayoutRecord,
  PosDashboardLayoutSchema,
  PosDashboardTile,
  PosCartLineInput,
  PosResolvedCartLine,
  PosTerminalRecord,
} from "@/features/pos/types";
import type { CustomerRecord } from "@/features/customers/types";
import type { ItemRecord, TaxProfileRecord } from "@/features/catalog/types";
import type { Locale } from "@/lib/i18n";
import { buildStarterPosLayoutRecord } from "@/features/pos/starter-layout";
import { isPosTileVisible } from "@/features/pos/tile-visuals";

type BuildPosLineArgs = {
  lines: PosCartLineInput[];
  items: ItemRecord[];
  taxes: TaxProfileRecord[];
  customer: CustomerRecord | null;
  customerItemPrices: Array<{ item_id: string; fixed_price: number | string | null; discount_percent?: number | string | null }>;
  customerGroupItemPrices: Array<{
    item_id: string;
    fixed_price: number | string | null;
    discount_percent?: number | string | null;
  }>;
  discountRules: Array<{
    scope: string;
    customer_id: string | null;
    customer_group_id: string | null;
    item_id: string | null;
    discount_type: "percent" | "fixed";
    value: number | string;
    priority: number | null;
    created_at: string;
  }>;
  locale: Locale;
  defaultLocationId?: string | null;
};

function roundMoney(value: number) {
  return Number(value.toFixed(2));
}

function getLocalizedValue(
  translations: Record<string, string | undefined> | null | undefined,
  locale: Locale,
  fallback: string,
) {
  return (
    translations?.[locale] ||
    translations?.en ||
    translations?.de ||
    translations?.fr ||
    fallback
  );
}

export function hasPosPermission(role: string, permission: string) {
  const normalizedRole =
    role === "store_manager" ? "manager" : role === "cashier" ? "staff" : role;
  const ownerAdmin = ["owner", "admin"];
  const manager = [...ownerAdmin, "manager"];
  const cashier = [...manager, "staff"];

  switch (permission) {
    case "manage_terminals":
    case "manage_pos_layout":
      return manager.includes(normalizedRole);
    case "close_register_session":
    case "open_cash_drawer_manual":
    case "view_shift_report":
    case "refund_pos_sale":
      return manager.includes(normalizedRole);
    case "override_price_pos":
    case "apply_manual_discount_pos":
    case "sell_at_terminal":
    case "open_register_session":
    case "reprint_receipt":
      return cashier.includes(normalizedRole);
    default:
      return ownerAdmin.includes(normalizedRole);
  }
}

export function validatePosLayoutSchema(schema: PosDashboardLayoutSchema) {
  const screenIds = new Set(schema.screens.map((screen) => screen.id));
  const defaultScreenId =
    schema.settings?.defaultScreenId ?? schema.defaultScreenId;

  if (defaultScreenId && !screenIds.has(defaultScreenId)) {
    return { valid: false, reason: "default-screen-missing" as const };
  }

  for (const tab of schema.tabs ?? []) {
    if (!screenIds.has(tab.targetScreenId)) {
      return { valid: false, reason: "tab-target-screen-missing" as const };
    }
  }

  for (const screen of schema.screens) {
    for (const region of screen.regions) {
      for (const tile of getPosRegionTiles(region)) {
        if (!isPosTileVisible(tile)) continue;
        if (
          tile.tileType === "navigation" &&
          (!tile.targetScreenId || !screenIds.has(tile.targetScreenId))
        ) {
          return { valid: false, reason: "target-screen-missing" as const };
        }
        if (tile.tileType === "product" && !tile.itemId) {
          return { valid: false, reason: "product-tile-item-missing" as const };
        }
        if (tile.tileType === "category" && !tile.categoryId) {
          return {
            valid: false,
            reason: "category-tile-category-missing" as const,
          };
        }
        if (tile.tileType === "collection" && !tile.productGroupId) {
          return {
            valid: false,
            reason: "collection-tile-group-missing" as const,
          };
        }
        if (
          (tile.tileType === "action" || tile.tileType === "payment") &&
          !tile.actionKey
        ) {
          return { valid: false, reason: "action-key-missing" as const };
        }
      }
    }
  }

  return { valid: true as const };
}

export function getPosRegionTiles(
  region: PosDashboardLayoutSchema["screens"][number]["regions"][number],
) {
  return [
    ...(region.tiles ?? []),
    ...(region.tileGroups ?? []).flatMap((group) => group.tiles),
  ];
}

export function getPosTileLabel(
  tile: { label: Record<string, string | undefined> },
  locale: Locale,
) {
  return (
    tile.label[locale] ||
    tile.label.en ||
    tile.label.de ||
    tile.label.fr ||
    "Untitled"
  );
}

export function getPosDefaultScreenId(schema: PosDashboardLayoutSchema) {
  return (
    schema.settings?.defaultScreenId ??
    schema.defaultScreenId ??
    schema.tabs?.[0]?.targetScreenId ??
    schema.screens[0]?.id ??
    "main"
  );
}

export function getPosScreenTabs(schema: PosDashboardLayoutSchema) {
  if (schema.tabs?.length) {
    return schema.tabs
      .slice()
      .sort((left, right) => left.sortOrder - right.sortOrder);
  }

  return schema.screens.map((screen, index) => ({
    id: `tab-${screen.id}`,
    label: screen.label,
    targetScreenId: screen.id,
    sortOrder: index + 1,
  }));
}

export function validatePosLayoutReferences(
  schema: PosDashboardLayoutSchema,
  references: {
    itemIds?: Set<string>;
    categoryIds?: Set<string>;
    productGroupIds?: Set<string>;
  },
) {
  const structural = validatePosLayoutSchema(schema);
  if (!structural.valid) return structural;

  for (const screen of schema.screens) {
    for (const region of screen.regions) {
      for (const tile of getPosRegionTiles(region)) {
        if (!isPosTileVisible(tile)) continue;
        if (
          tile.itemId &&
          references.itemIds &&
          !references.itemIds.has(tile.itemId)
        ) {
          return { valid: false, reason: "product-reference-invalid" as const };
        }
        if (
          tile.categoryId &&
          references.categoryIds &&
          !references.categoryIds.has(tile.categoryId)
        ) {
          return {
            valid: false,
            reason: "category-reference-invalid" as const,
          };
        }
        if (
          tile.productGroupId &&
          references.productGroupIds &&
          !references.productGroupIds.has(tile.productGroupId)
        ) {
          return {
            valid: false,
            reason: "collection-reference-invalid" as const,
          };
        }
      }
    }
  }

  return { valid: true as const };
}

export function resolvePosLayoutByPriority(
  layouts: PosDashboardLayoutRecord[],
  params: {
    branchId?: string | null;
    terminalId?: string | null;
    requirePublished?: boolean;
  },
) {
  const candidates = params.requirePublished
    ? layouts.filter((layout) => (layout.status ?? "published") === "published")
    : layouts;

  return (
    candidates.find(
      (layout) =>
        layout.terminal_id && layout.terminal_id === params.terminalId,
    ) ??
    candidates.find(
      (layout) =>
        !layout.terminal_id &&
        layout.branch_id &&
        layout.branch_id === params.branchId,
    ) ??
    candidates.find(
      (layout) =>
        !layout.terminal_id &&
        !layout.branch_id &&
        layout.is_default &&
        (layout.scope_type ?? "tenant") === "tenant",
    ) ??
    null
  );
}

export function buildSystemDefaultPosLayout(
  tenantId: string,
): PosDashboardLayoutRecord {
  return buildStarterPosLayoutRecord(tenantId);
}

export function switchPosScreenPreservingCart<T>(params: {
  cartLines: T[];
  screenStack: string[];
  currentScreenId: string;
  targetScreenId: string;
  resetStack?: boolean;
}) {
  return {
    screenId: params.targetScreenId,
    screenStack: params.resetStack
      ? []
      : [...params.screenStack, params.currentScreenId],
    cartLines: params.cartLines,
  };
}

export function getRestrictedPosActionPermission(tile: PosDashboardTile) {
  if (tile.requiredPermission) return tile.requiredPermission;

  switch (tile.actionKey) {
    case "open_drawer":
    case "manager_menu":
      return "open_cash_drawer_manual";
    case "apply_discount":
      return "apply_manual_discount_pos";
    case "price_check":
    case "search":
    case "scan_mode":
    case "pay":
    case "clear_cart":
    case "hold_sale":
    case "resume_sale":
    case "add_customer":
    case "print_last_receipt":
    case "reprint_receipt":
      return "sell_at_terminal";
    case "close_session":
      return "close_register_session";
    default:
      return "sell_at_terminal";
  }
}

export function mergeScannedItem(params: {
  existingLines: Array<{ itemId: string; quantity: number }>;
  itemId: string;
  mergeMode: boolean;
}) {
  if (!params.mergeMode) {
    return [
      ...params.existingLines,
      {
        itemId: params.itemId,
        quantity: 1,
      },
    ];
  }

  let merged = false;
  const next = params.existingLines.map((line) => {
    if (!merged && line.itemId === params.itemId) {
      merged = true;
      return { ...line, quantity: line.quantity + 1 };
    }

    return line;
  });

  if (!merged) {
    next.push({ itemId: params.itemId, quantity: 1 });
  }

  return next;
}

export function getPosLocaleLabels(locale: Locale) {
  if (locale === "de") {
    return {
      receipt_title: "Kassenbon",
      cashier: "Kassierer",
      terminal: "Terminal",
      customer: "Kunde",
      payment: "Zahlung",
      change_due: "Rueckgeld",
      subtotal: "Zwischensumme",
      tax: "Steuer",
      total: "Gesamt",
    };
  }

  if (locale === "fr") {
    return {
      receipt_title: "Ticket",
      cashier: "Caissier",
      terminal: "Terminal",
      customer: "Client",
      payment: "Paiement",
      change_due: "Monnaie",
      subtotal: "Sous-total",
      tax: "Taxe",
      total: "Total",
    };
  }

  return {
    receipt_title: "Receipt",
    cashier: "Cashier",
    terminal: "Terminal",
    customer: "Customer",
    payment: "Payment",
    change_due: "Change due",
    subtotal: "Subtotal",
    tax: "Tax",
    total: "Total",
  };
}

export function buildPosResolvedLines(
  args: BuildPosLineArgs,
): PosResolvedCartLine[] {
  const itemMap = new Map(args.items.map((item) => [item.id, item]));
  const taxMap = new Map(args.taxes.map((tax) => [tax.id, tax]));
  // A percent-only rule has no fixed_price; Number(null) is 0, which sold the item for free.
  const fixedPrices = (entries: typeof args.customerItemPrices) =>
    new Map(
      entries
        .filter((entry) => entry.fixed_price !== null && entry.fixed_price !== undefined)
        .map((entry) => [entry.item_id, Number(entry.fixed_price)]),
    );
  const customerPriceMap = fixedPrices(args.customerItemPrices);
  const customerGroupPriceMap = fixedPrices(args.customerGroupItemPrices);
  // Same as invoices: a per-item discount_percent lowers the unit price (customer first, then group).
  const discountPercents = (entries: typeof args.customerItemPrices) =>
    new Map(
      entries
        .filter((entry) => Number(entry.discount_percent ?? 0) > 0)
        .map((entry) => [entry.item_id, Number(entry.discount_percent)]),
    );
  const customerPercentMap = discountPercents(args.customerItemPrices);
  const customerGroupPercentMap = discountPercents(args.customerGroupItemPrices);

  return args.lines.map((line) => {
    const item = itemMap.get(line.itemId);
    if (!item) {
      throw new Error("item-not-found");
    }
    if (!item.is_active || item.allow_sales_pos === false) {
      throw new Error("item-not-sellable");
    }

    const taxProfile = item.tax_profile_id
      ? (taxMap.get(item.tax_profile_id) ?? null)
      : null;
    if (!taxProfile?.is_active) {
      throw new Error("tax-profile-not-found");
    }
    const matchingDiscountRules = args.discountRules
      .filter((rule) => {
        if (rule.item_id && rule.item_id !== item.id) return false;
        if (rule.scope === "customer" && rule.customer_id !== args.customer?.id)
          return false;
        if (
          rule.scope === "customer-group" &&
          rule.customer_group_id !== args.customer?.customer_group_id
        )
          return false;
        return true;
      })
      .sort(
        (left, right) =>
          Number(left.priority ?? 100) - Number(right.priority ?? 100) ||
          left.created_at.localeCompare(right.created_at),
      );

    const automaticDiscount = matchingDiscountRules[0];
    const priceResolution = resolveLinePrice({
      manualUnitPrice: line.manualUnitPrice,
      draftUnitPrice: Number(line.unitPrice ?? item.base_price),
      basePrice: Number(item.base_price),
      fixedPrices: [
        customerPriceMap.has(item.id)
          ? { scope: "customer", amount: customerPriceMap.get(item.id)! }
          : null,
        customerGroupPriceMap.has(item.id)
          ? {
              scope: "customer-group",
              amount: customerGroupPriceMap.get(item.id)!,
            }
          : null,
      ].filter(
        (
          value,
        ): value is { scope: "customer" | "customer-group"; amount: number } =>
          Boolean(value),
      ),
      discountRules: [
        customerPercentMap.has(item.id)
          ? { scope: "customer" as const, type: "percent" as const, value: customerPercentMap.get(item.id)!, priority: 0 }
          : null,
        customerGroupPercentMap.has(item.id)
          ? { scope: "customer-group" as const, type: "percent" as const, value: customerGroupPercentMap.get(item.id)!, priority: 1 }
          : null,
      ].filter((rule) => rule !== null),
    });

    const discountResolution = resolveLineDiscount({
      manualDiscount:
        line.manualDiscount || Number(line.discountValue ?? 0) > 0,
      draftType: line.discountType ?? "fixed",
      draftValue: Number(line.discountValue ?? 0),
      automatic: automaticDiscount
        ? {
            type: automaticDiscount.discount_type,
            value: Number(automaticDiscount.value),
            source:
              automaticDiscount.scope === "customer-group"
                ? "customer-group"
                : automaticDiscount.scope === "customer"
                  ? "customer"
                  : "customer-group",
          }
        : args.customer && Number(args.customer.default_discount_percent) > 0
          ? {
              type: "percent",
              value: Number(args.customer.default_discount_percent),
              source: "customer",
            }
          : null,
    });

    return {
      ...line,
      item,
      description: getLocalizedValue(
        item.name_translations,
        args.locale,
        item.sku,
      ),
      unitSnapshot: item.unit_of_measure,
      unitPrice: roundMoney(priceResolution.unitPrice),
      discountType: discountResolution.discountType,
      discountValue: roundMoney(discountResolution.discountValue),
      taxProfile,
      taxRate: Number(taxProfile?.rate_percent ?? 0),
      taxMode: taxProfile.mode,
      priceSource: priceResolution.priceSource,
      discountSource: discountResolution.discountSource,
      sourceInventoryLocationId:
        line.sourceInventoryLocationId ?? args.defaultLocationId ?? null,
    };
  });
}

export function calculatePosTotals(lines: PosResolvedCartLine[]) {
  const calculatedLines = lines.map((line) =>
    calculateInvoiceLine({
      lineType: "item",
      itemId: line.itemId,
      description: line.description,
      quantity: line.quantity,
      unitSnapshot: line.unitSnapshot,
      unitPrice: line.unitPrice,
      discountType: line.discountType,
      discountValue: line.discountValue,
      taxProfileId: line.taxProfile?.id ?? "",
      taxRate: line.taxRate,
      taxMode: line.taxMode,
      sourceInventoryLocationId: line.sourceInventoryLocationId ?? null,
      metadata: {
        note: line.note ?? null,
        price_source: line.priceSource,
        discount_source: line.discountSource,
      },
    }),
  );

  const summary = calculateInvoiceSummary({
    lines: calculatedLines,
    fees: 0,
    paid: 0,
  });

  return { calculatedLines, summary };
}

export function calculatePosPaymentSummary(
  payments: Array<{ amount: number; tenderedAmount?: number | null }>,
  total: number,
) {
  const paid = roundMoney(
    payments.reduce((sum, payment) => sum + Number(payment.amount), 0),
  );
  const tendered = roundMoney(
    payments.reduce(
      (sum, payment) => sum + Number(payment.tenderedAmount ?? payment.amount),
      0,
    ),
  );

  return {
    paid,
    tendered,
    changeDue: roundMoney(Math.max(tendered - total, 0)),
    remaining: roundMoney(Math.max(total - paid, 0)),
  };
}

export function getReceiptNumberDisplay(
  documentNumber: string | null | undefined,
) {
  return documentNumber || "POS-DRAFT";
}

export function getTerminalConfig<T>(
  terminal: PosTerminalRecord | null | undefined,
  key: string,
  fallback: T,
) {
  if (!terminal?.config || typeof terminal.config !== "object") {
    return fallback;
  }

  return (terminal.config[key] as T | undefined) ?? fallback;
}
