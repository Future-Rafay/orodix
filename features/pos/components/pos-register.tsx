"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import type { Route } from "next";
import {
  Search,
  CreditCard,
  ScanLine,
  Trash2,
  ArrowLeft,
  Home,
  ChevronLeft,
  Printer,
  Shield,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

import {
  cancelHeldPosSaleAction,
  completePosSaleAction,
  holdPosSaleAction,
  previewPosCartAction,
  listDynamicPosProductsAction,
  openCashDrawerAction,
  reprintReceiptAction,
  resumeHeldPosSaleAction,
  saveRestaurantOrderAction,
} from "@/features/pos/actions/pos-actions";
import {
  getPosDefaultScreenId,
  getPosScreenTabs,
  getPosTileLabel,
  getRestrictedPosActionPermission,
  hasPosPermission,
  switchPosScreenPreservingCart,
} from "@/features/pos/server/engine";
import type {
  PosDashboardLayoutRecord,
  PosDashboardTile,
  PosHeldSaleRecord,
  PosRegisterSessionRecord,
  RestaurantHallRecord,
  RestaurantOrderRecord,
  RestaurantTableRecord,
  PosSessionSaleHistoryEntry,
  PosTerminalRecord,
} from "@/features/pos/types";
import type { PosBehaviorHooks } from "@/features/business-behaviors/server";
import type {
  CatalogCategoryRecord,
  ItemRecord,
  TaxProfileRecord,
} from "@/features/catalog/types";
import type { CustomerRecord } from "@/features/customers/types";
import type {
  ProductGroupItemRecord,
  ProductGroupRecord,
} from "@/features/ecommerce/types";
import type { InventoryLocationRecord } from "@/features/inventory/types";
import type { MembershipRole } from "@/features/tenant/types";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";
import { formatCurrency } from "@/lib/format";
import {
  addPosItemToCart,
  calculatePosRuntimeCart,
  findPosRuntimeBarcodeItem,
  filterPosDailySpecialItems,
  filterPosFavoriteItems,
  filterPosVisibleItems,
  filterPosItemsByCategory,
  getCategoryProductIndicators,
  getFastMovingPosItems,
  getPosRuntimeItemLabel,
  getRecentlyAddedPosItems,
  searchPosRuntimeItems,
  sortPosRuntimeItems,
  validateSinglePosPayment,
  type PosRuntimeCartLine,
  type PosRuntimeCartLineDetail,
} from "@/features/pos/runtime";
import {
  resolvePosItemBehavior,
  type PosBehaviorMetadata,
  type PosItemBehaviorInstruction,
} from "@/features/pos/behavior-runtime";
import { isRestaurantMode as detectRestaurantMode } from "@/features/business-behaviors/restaurant-runtime";
import {
  getStableTileColor,
  getBrowserImageSource,
  getCategoryImageSource,
  getPosTileImageSource,
  getTileBackgroundColor,
  getTileImageObjectFit,
  getTileTextColor,
  isPosTileGroupVisible,
  isPosTileVisible,
} from "@/features/pos/tile-visuals";
import {
  ClientClock,
  ClientFormattedDateTime,
} from "@/features/pos/components/client-date-time";

type PosRegisterProps = {
  locale: Locale;
  tenantId: string;
  terminal: PosTerminalRecord;
  session: PosRegisterSessionRecord | null;
  items: ItemRecord[];
  taxes: TaxProfileRecord[];
  categories: CatalogCategoryRecord[];
  productGroups: ProductGroupRecord[];
  productGroupItems: ProductGroupItemRecord[];
  customers: CustomerRecord[];
  locations: InventoryLocationRecord[];
  restaurantHalls: RestaurantHallRecord[];
  restaurantTables: RestaurantTableRecord[];
  activeRestaurantOrders: RestaurantOrderRecord[];
  role: MembershipRole;
  layout: PosDashboardLayoutRecord | null;
  cashierLabel: string;
  branchLabel: string;
  salesHistory?: PosSessionSaleHistoryEntry[];
  heldSales?: PosHeldSaleRecord[];
  behaviorHooks: PosBehaviorHooks;
};

type CartLineState = PosRuntimeCartLine;
type DynamicProductVisual = {
  imageUrl?: string | null;
  fallbackColor?: string | null;
};
type DynamicProductMode =
  | ({ type: "category"; id: string; label: string } & DynamicProductVisual)
  | ({ type: "collection"; id: string; label: string } & DynamicProductVisual)
  | ({
      type: "smart_group";
      smartGroup: "favorites" | "daily_specials" | "fast_moving" | "recently_added";
      label: string;
    } & DynamicProductVisual)
  | null;

type ReceiptPreviewState = {
  receiptId: string;
  documentNumber?: string | null;
  issueDate?: string | null;
  terminalName?: string;
  lines: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  totals: {
    subtotal: number;
    discount: number;
    tax: number;
    total: number;
  };
  paymentMethod: "cash" | "card" | "mobile_payment" | "other";
  paid: number;
  amountTendered: number;
  changeDue: number;
  branchName: string;
  cashierName: string;
  customerName: string | null;
};

type PendingBehaviorPrompt = {
  item: ItemRecord;
  options?: {
    keepProductGridOpen?: boolean;
    unitPrice?: number | string | null;
    variantId?: string | null;
    variantLabel?: string | null;
  };
  instructions: PosItemBehaviorInstruction[];
};

function getItemLabel(item: ItemRecord, locale: Locale) {
  return getPosRuntimeItemLabel(item, locale);
}

function getCategoryLabel(category: CatalogCategoryRecord, locale: Locale) {
  return (
    category.name_translations[locale] ||
    category.name_translations.en ||
    category.code
  );
}

export function PosRegister({
  locale,
  tenantId,
  terminal,
  session,
  items,
  taxes,
  categories,
  productGroups,
  productGroupItems,
  customers,
  restaurantHalls,
  restaurantTables,
  activeRestaurantOrders,
  role,
  layout,
  cashierLabel,
  branchLabel,
  salesHistory = [],
  heldSales = [],
  behaviorHooks,
}: PosRegisterProps) {
  const t = useTranslations("POS.register");
  const router = useRouter();
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [search, setSearch] = useState("");
  const [barcode, setBarcode] = useState("");
  const [screenId, setScreenId] = useState(
    layout ? getPosDefaultScreenId(layout.layout_schema) : "main",
  );
  const [screenStack, setScreenStack] = useState<string[]>([]);
  const [categoryFilterId, setCategoryFilterId] = useState<string | null>(null);
  const [collectionFilterId, setCollectionFilterId] = useState<string | null>(
    null,
  );
  const [dynamicProductMode, setDynamicProductMode] =
    useState<DynamicProductMode>(null);
  const [liveProductItems, setLiveProductItems] = useState<ItemRecord[] | null>(
    null,
  );
  const [variantSelectionItem, setVariantSelectionItem] =
    useState<ItemRecord | null>(null);
  const [restaurantServiceMode, setRestaurantServiceMode] = useState<
    "dine_in" | "takeaway"
  >("dine_in");
  const [selectedRestaurantHallId, setSelectedRestaurantHallId] =
    useState<string>("");
  const [selectedRestaurantTableId, setSelectedRestaurantTableId] =
    useState<string>("");
  const [restaurantOrderNote, setRestaurantOrderNote] = useState("");
  const [activeRestaurantOrderId, setActiveRestaurantOrderId] = useState<
    string | null
  >(null);
  const [isLoadingDynamicProducts, setIsLoadingDynamicProducts] =
    useState(false);
  const [paymentMethod, setPaymentMethod] = useState<
    "cash" | "card" | "mobile_payment" | "other"
  >("cash");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [tenderedAmount, setTenderedAmount] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [activeOperationalTab, setActiveOperationalTab] = useState<
    "cart" | "payment"
  >("cart");
  const [mobilePanel, setMobilePanel] = useState<
    "products" | "cart" | "payment"
  >("products");
  const [holdNote, setHoldNote] = useState("");
  const [localHeldSales, setLocalHeldSales] = useState(heldSales);
  const [lastReceiptId, setLastReceiptId] = useState<string | null>(null);
  const [receiptPreview, setReceiptPreview] =
    useState<ReceiptPreviewState | null>(null);
  const [cartLines, setCartLines] = useState<CartLineState[]>([]);
  const [pendingBehaviorPrompt, setPendingBehaviorPrompt] =
    useState<PendingBehaviorPrompt | null>(null);
  const [behaviorQuantity, setBehaviorQuantity] = useState("");
  const [behaviorNote, setBehaviorNote] = useState("");
  const [behaviorSerialNumber, setBehaviorSerialNumber] = useState("");
  const [behaviorImei, setBehaviorImei] = useState("");
  const [behaviorBatchNumber, setBehaviorBatchNumber] = useState("");
  const [behaviorExpiryDate, setBehaviorExpiryDate] = useState("");
  const [behaviorAgeConfirmed, setBehaviorAgeConfirmed] = useState(false);
  const [behaviorModifierConfirmed, setBehaviorModifierConfirmed] =
    useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const selectedCustomer =
    customers.find((customer) => customer.id === selectedCustomerId) ?? null;
  const canOpenManagerMenu =
    hasPosPermission(role, "manage_pos_layout") ||
    hasPosPermission(role, "open_cash_drawer_manual");
  const canManageProducts = ["owner", "admin", "manager"].includes(role);
  const isRestaurantMode =
    detectRestaurantMode(behaviorHooks.enabledBehaviorKeys) ||
    layout?.name.toLowerCase().includes("restaurant");
  const selectedRestaurantTable =
    restaurantTables.find((table) => table.id === selectedRestaurantTableId) ??
    null;
  const selectedRestaurantTableLabel =
    selectedRestaurantTable?.display_name ||
    selectedRestaurantTable?.table_number ||
    null;
  const restaurantTablesForHall = restaurantTables.filter(
    (table) =>
      !selectedRestaurantHallId || table.hall_id === selectedRestaurantHallId,
  );
  const activeRestaurantOrderByTableId = new Map(
    activeRestaurantOrders
      .filter((order) => order.table_id)
      .map((order) => [order.table_id as string, order]),
  );

  function focusOperationalTab(nextTab: "cart" | "payment") {
    setActiveOperationalTab(nextTab);
    setMobilePanel(nextTab);
  }

  function scrollToRegisterSection(section: "products" | "operational") {
    const element = document.getElementById(
      section === "products" ? "pos-products" : "pos-operational",
    );
    element?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const activeScreen =
    layout?.layout_schema.screens.find((screen) => screen.id === screenId) ??
    layout?.layout_schema.screens[0] ??
    null;
  const layoutTabs = layout ? getPosScreenTabs(layout.layout_schema) : [];

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  async function toggleFullscreen() {
    try {
      if (!document.documentElement.requestFullscreen || !document.exitFullscreen) {
        setMessage(t("fullscreenUnavailable"));
        return;
      }
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      setMessage(t("fullscreenUnavailable"));
    }
  }

  const visibleItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (liveProductItems) {
      return sortPosRuntimeItems(searchPosRuntimeItems(
        liveProductItems,
        term,
        locale,
        categories,
      ), locale).slice(0, 24);
    }
    const collectionItemIds = collectionFilterId
      ? new Set(
          productGroupItems
            .filter((entry) => entry.product_group_id === collectionFilterId)
            .map((entry) => entry.item_id),
        )
      : null;

    const filtered = filterPosVisibleItems(items).filter((item) => {
      if (
        categoryFilterId &&
        item.category_id !== categoryFilterId &&
        item.subcategory_id !== categoryFilterId
      ) {
        return false;
      }
      if (collectionItemIds && !collectionItemIds.has(item.id)) {
        return false;
      }
      return true;
    });

    return sortPosRuntimeItems(
      searchPosRuntimeItems(filtered, term, locale, categories),
      locale,
    ).slice(0, 24);
  }, [
    categories,
    categoryFilterId,
    collectionFilterId,
    items,
    locale,
    liveProductItems,
    productGroupItems,
    search,
  ]);
  const legacyBrowseItems = dynamicProductMode ? [] : visibleItems;

  function getLocalDynamicItems(mode: DynamicProductMode) {
    if (!mode) return sortPosRuntimeItems(filterPosVisibleItems(items), locale);
    if (mode.type === "category") {
      return sortPosRuntimeItems(filterPosItemsByCategory(items, mode.id), locale);
    }
    if (mode.type === "collection") {
      const collectionItemIds = new Set(
        productGroupItems
          .filter((entry) => entry.product_group_id === mode.id)
          .map((entry) => entry.item_id),
      );
      return sortPosRuntimeItems(
        filterPosVisibleItems(items).filter((item) => collectionItemIds.has(item.id)),
        locale,
      );
    }
    if (mode.smartGroup === "favorites") {
      return sortPosRuntimeItems(filterPosFavoriteItems(items), locale);
    }
    if (mode.smartGroup === "daily_specials") {
      return sortPosRuntimeItems(filterPosDailySpecialItems(items), locale);
    }
    if (mode.smartGroup === "recently_added") {
      return getRecentlyAddedPosItems(items, 24);
    }
    return getFastMovingPosItems(items, 24);
  }

  const refreshDynamicProductGrid = useCallback(
    (mode: Exclude<DynamicProductMode, null>, options?: { quiet?: boolean }) => {
      if (!options?.quiet) {
        setIsLoadingDynamicProducts(true);
      }
      startTransition(async () => {
        const result = await listDynamicPosProductsAction({
          tenantId,
          categoryId: mode.type === "category" ? mode.id : null,
          productGroupId: mode.type === "collection" ? mode.id : null,
          smartGroup: mode.type === "smart_group" ? mode.smartGroup : null,
          limit: 24,
        });
        if (result.status === "success") {
          setLiveProductItems(sortPosRuntimeItems(result.items, locale));
          setMessage(null);
        } else if (!options?.quiet) {
          setMessage(result.message);
        }
        if (!options?.quiet) {
          setIsLoadingDynamicProducts(false);
        }
      });
    },
    [locale, tenantId],
  );

  function openDynamicProductGrid(mode: DynamicProductMode) {
    if (!mode) return;
    setDynamicProductMode(mode);
    setLiveProductItems(getLocalDynamicItems(mode));
    setSearch("");
    refreshDynamicProductGrid(mode);
  }

  useEffect(() => {
    if (!dynamicProductMode) return;
    const intervalId = window.setInterval(() => {
      refreshDynamicProductGrid(dynamicProductMode, { quiet: true });
    }, 30_000);

    return () => window.clearInterval(intervalId);
  }, [dynamicProductMode, refreshDynamicProductGrid]);

  function closeDynamicProductGrid() {
    setDynamicProductMode(null);
    setLiveProductItems(null);
    setCategoryFilterId(null);
    setCollectionFilterId(null);
  }

  const clientCartDetailed = useMemo(
    () =>
      calculatePosRuntimeCart({
        lines: cartLines,
        items,
        taxes,
        locale,
      }).detailedLines,
    [cartLines, items, locale, taxes],
  );
  const clientTotals = useMemo(() => {
    return calculatePosRuntimeCart({
      lines: cartLines,
      items,
      taxes,
      locale,
    }).totals;
  }, [cartLines, items, locale, taxes]);

  // The local estimate only knows list prices; the server also applies customer/group prices and discount rules.
  // Show and charge the server's prices once they arrive for the current cart and customer.
  const previewKey = JSON.stringify([selectedCustomerId, buildCartLineInputs()]);
  const [serverPreview, setServerPreview] = useState<{
    key: string;
    totals: { subtotal: number; discount: number; tax: number; total: number };
    lines: Array<{ unitPrice: number; lineTotal: number }>;
  } | null>(null);
  useEffect(() => {
    if (cartLines.length === 0) return;
    const key = previewKey;
    const timer = window.setTimeout(async () => {
      const [customerId, lines] = JSON.parse(key) as [string, unknown];
      const result = await previewPosCartAction({ tenantId, values: { customerId: customerId || null, locale, lines } });
      if (result.status === "success") setServerPreview({ key, totals: result.totals, lines: result.lines });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [previewKey, cartLines.length, tenantId, locale]);
  const preview = serverPreview?.key === previewKey ? serverPreview : null;
  const cartDetailed = preview
    ? clientCartDetailed.map((line, index) => ({ ...line, ...preview.lines[index] }))
    : clientCartDetailed;
  const totals = preview ? { ...clientTotals, ...preview.totals } : clientTotals;

  const changeDue = Math.max(
    Number(tenderedAmount || paymentAmount || 0) - totals.total,
    0,
  );
  const quickCashAmounts = useMemo(() => {
    const total = Math.ceil(totals.total);
    return Array.from(new Set([total, 10, 20, 50, 100]))
      .filter((amount) => amount > 0 && amount >= total)
      .slice(0, 4);
  }, [totals.total]);

  function resetBehaviorPrompt() {
    setPendingBehaviorPrompt(null);
    setBehaviorQuantity("");
    setBehaviorNote("");
    setBehaviorSerialNumber("");
    setBehaviorImei("");
    setBehaviorBatchNumber("");
    setBehaviorExpiryDate("");
    setBehaviorAgeConfirmed(false);
    setBehaviorModifierConfirmed(false);
  }

  function addResolvedItem(
    itemId: string,
    options?: {
      keepProductGridOpen?: boolean;
      unitPrice?: number | string | null;
      variantId?: string | null;
      variantLabel?: string | null;
      quantity?: number;
      behaviorMetadata?: PosBehaviorMetadata;
    },
  ) {
    if (!options?.keepProductGridOpen) {
      setActiveOperationalTab("cart");
      setMobilePanel("cart");
    }
    setCartLines((current) =>
      addPosItemToCart({
        currentLines: current,
        itemId,
        defaultLocationId: terminal.default_inventory_location_id,
        unitPrice: options?.unitPrice,
        variantId: options?.variantId,
        variantLabel: options?.variantLabel,
        quantity: options?.quantity,
        behaviorMetadata: options?.behaviorMetadata,
      }),
    );
  }

  function addItem(
    itemId: string,
    options?: {
      keepProductGridOpen?: boolean;
      unitPrice?: number | string | null;
      variantId?: string | null;
      variantLabel?: string | null;
    },
  ) {
    const item = items.find((entry) => entry.id === itemId);
    if (!item) return;

    const resolution = resolvePosItemBehavior({
      item,
      enabledBehaviors: behaviorHooks.enabledBehaviorKeys,
      context: { terminalId: terminal.id },
    });

    const kitchenInstruction = resolution.instructions.find(
      (instruction) => instruction.type === "mark_kitchen_required",
    );
    const kitchenMetadata: PosBehaviorMetadata =
      kitchenInstruction?.type === "mark_kitchen_required"
        ? {
            kitchenRequired: true,
            kitchenStation: kitchenInstruction.station ?? null,
            preparationTimeMinutes:
              kitchenInstruction.preparationMinutes ?? null,
          }
        : {};

    if (!resolution.requiresPrompt) {
      addResolvedItem(itemId, {
        ...options,
        behaviorMetadata: Object.keys(kitchenMetadata).length
          ? kitchenMetadata
          : undefined,
      });
      return;
    }

    setPendingBehaviorPrompt({
      item,
      options,
      instructions: resolution.instructions,
    });
    setBehaviorQuantity("");
    setBehaviorNote("");
    setBehaviorSerialNumber("");
    setBehaviorImei("");
    setBehaviorBatchNumber("");
    setBehaviorExpiryDate("");
    setBehaviorAgeConfirmed(false);
    setBehaviorModifierConfirmed(false);
  }

  function confirmBehaviorPrompt() {
    if (!pendingBehaviorPrompt) return;
    const { item, options, instructions } = pendingBehaviorPrompt;
    const hasWeightPrompt = instructions.some(
      (instruction) => instruction.type === "prompt_weight",
    );
    const hasQuantityPrompt = instructions.some(
      (instruction) => instruction.type === "prompt_quantity",
    );
    const hasNotePrompt = instructions.some(
      (instruction) => instruction.type === "prompt_note",
    );
    const hasSerialPrompt = instructions.some(
      (instruction) =>
        instruction.type === "prompt_serial" &&
        instruction.field === "serial_number",
    );
    const hasImeiPrompt = instructions.some(
      (instruction) =>
        instruction.type === "prompt_serial" && instruction.field === "imei",
    );
    const hasBatchPrompt = instructions.some(
      (instruction) => instruction.type === "prompt_batch_expiry",
    );
    const hasAgePrompt = instructions.some(
      (instruction) => instruction.type === "prompt_age_confirmation",
    );
    const hasModifierPrompt = instructions.some(
      (instruction) => instruction.type === "prompt_modifier_placeholder",
    );
    const kitchenInstruction = instructions.find(
      (instruction) => instruction.type === "mark_kitchen_required",
    );

    const quantity =
      hasWeightPrompt || hasQuantityPrompt ? Number(behaviorQuantity) : 1;
    if ((hasWeightPrompt || hasQuantityPrompt) && quantity <= 0) {
      setMessage(hasWeightPrompt ? "Weight is required." : "Quantity is required.");
      return;
    }
    if (hasNotePrompt && !behaviorNote.trim()) {
      setMessage("Note is required.");
      return;
    }
    if (hasSerialPrompt && !behaviorSerialNumber.trim()) {
      setMessage("Serial number is required.");
      return;
    }
    if (hasImeiPrompt && !behaviorImei.trim()) {
      setMessage("IMEI is required.");
      return;
    }
    if (hasBatchPrompt && item.requires_batch_number && !behaviorBatchNumber.trim()) {
      setMessage("Batch number is required.");
      return;
    }
    if (hasBatchPrompt && item.requires_expiry_date && !behaviorExpiryDate.trim()) {
      setMessage("Expiry date is required.");
      return;
    }
    if (hasAgePrompt && !behaviorAgeConfirmed) {
      setMessage("Age confirmation is required.");
      return;
    }
    if (hasModifierPrompt && !behaviorModifierConfirmed) {
      setMessage("Confirm modifier placeholder to continue.");
      return;
    }

    const metadata: PosBehaviorMetadata = {
      ...(hasNotePrompt ? { note: behaviorNote.trim() } : {}),
      ...(hasQuantityPrompt ? { enteredQuantity: quantity } : {}),
      ...(hasWeightPrompt ? { enteredWeight: quantity } : {}),
      ...(hasSerialPrompt
        ? { serialNumber: behaviorSerialNumber.trim() }
        : {}),
      ...(hasImeiPrompt ? { imei: behaviorImei.trim() } : {}),
      ...(hasBatchPrompt && behaviorBatchNumber.trim()
        ? { batchNumber: behaviorBatchNumber.trim() }
        : {}),
      ...(hasBatchPrompt && behaviorExpiryDate
        ? { expiryDate: behaviorExpiryDate }
        : {}),
      ...(hasAgePrompt ? { ageConfirmed: true } : {}),
      ...(hasModifierPrompt ? { modifierPlaceholder: true } : {}),
      ...(kitchenInstruction?.type === "mark_kitchen_required"
        ? {
            kitchenRequired: true,
            kitchenStation: kitchenInstruction.station ?? null,
            preparationTimeMinutes:
              kitchenInstruction.preparationMinutes ?? null,
          }
        : {}),
    };

    addResolvedItem(item.id, {
      ...options,
      quantity,
      behaviorMetadata: metadata,
    });
    setMessage(null);
    resetBehaviorPrompt();
  }

  function clearCartWithConfirmation() {
    if (cartLines.length === 0) return;
    if (window.confirm(t("confirmClearSale"))) {
      setCartLines([]);
      setSelectedCustomerId("");
      setPaymentAmount("");
      setTenderedAmount("");
      setMessage(null);
      setActiveOperationalTab("cart");
      setMobilePanel("cart");
    }
  }

  function openManagerMenu() {
    setMessage(t("managerMenuReady"));
  }

  function reprintSelectedReceipt(salesDocumentId: string) {
    startTransition(async () => {
      setMessage(null);
      const result = await reprintReceiptAction({
        locale,
        tenantId,
        values: { salesDocumentId },
      });

      if (result?.status === "error") {
        setMessage(result.message);
        return;
      }

      setLastReceiptId(salesDocumentId);
      setMessage(t("receiptReprintLogged"));
      window.open(buildLocalePath(locale, `/pos/receipt/${salesDocumentId}`), "_blank");
    });
  }

  function exitPos() {
    if (
      cartLines.length > 0 &&
      !window.confirm("You have an active sale. Exit and discard cart?")
    ) {
      return;
    }

    router.push(buildLocalePath(locale, "/pos"));
  }

  function navigateToScreen(targetScreenId: string) {
    setCategoryFilterId(null);
    setCollectionFilterId(null);
    setDynamicProductMode(null);
    setLiveProductItems(null);
    const next = switchPosScreenPreservingCart({
      cartLines,
      screenStack,
      currentScreenId: screenId,
      targetScreenId,
    });
    setScreenStack(next.screenStack);
    setScreenId(next.screenId);
  }

  function goHome() {
    setCategoryFilterId(null);
    setCollectionFilterId(null);
    setDynamicProductMode(null);
    setLiveProductItems(null);
    setScreenStack([]);
    setScreenId(layout ? getPosDefaultScreenId(layout.layout_schema) : "main");
  }

  function goBack() {
    setCategoryFilterId(null);
    setCollectionFilterId(null);
    if (dynamicProductMode) {
      closeDynamicProductGrid();
      return;
    }
    setScreenStack((current) => {
      const next = [...current];
      const previous = next.pop();
      if (previous) setScreenId(previous);
      return next;
    });
  }

  function runTileAction(tile: PosDashboardTile) {
    const requiredPermission = getRestrictedPosActionPermission(tile);
    if (!hasPosPermission(role, requiredPermission)) {
      setMessage("action-forbidden");
      return;
    }

    switch (tile.actionKey) {
      case "pay":
        if (
          tile.actionPayload?.method === "cash" ||
          tile.actionPayload?.method === "card" ||
          tile.actionPayload?.method === "mobile_payment" ||
          tile.actionPayload?.method === "other"
        ) {
          setPaymentMethod(tile.actionPayload.method);
        }
        setPaymentAmount(String(totals.total));
        focusOperationalTab("payment");
        break;
      case "clear_cart":
        clearCartWithConfirmation();
        break;
      case "hold_sale":
        holdCurrentSale();
        break;
      case "search":
        setSearch("");
        break;
      case "scan_mode":
        setBarcode("");
        break;
      case "open_smart_group":
        {
          const smartGroup = tile.smartGroup ?? tile.actionPayload?.smartGroup;
          if (
            smartGroup === "favorites" ||
            smartGroup === "daily_specials" ||
            smartGroup === "fast_moving" ||
            smartGroup === "recently_added"
          ) {
          openDynamicProductGrid({
            type: "smart_group",
            smartGroup,
            label: getPosTileLabel(tile, locale),
            imageUrl: getBrowserImageSource(tile.visual?.imageUrl),
            fallbackColor: getTileBackgroundColor(tile),
          });
          }
        }
        break;
      case "open_drawer":
        startTransition(async () => {
          const result = await openCashDrawerAction({
            locale,
            tenantId,
            values: {
              terminalId: terminal.id,
              registerSessionId: session?.id ?? null,
              reason: "Action tile open drawer",
            },
          });
          setMessage(
            result?.status === "error" ? result.message : t("drawerOpened"),
          );
        });
        break;
      case "reprint_receipt":
        if (lastReceiptId) {
          reprintSelectedReceipt(lastReceiptId);
        } else {
          setMessage("No receipt available yet");
        }
        break;
      case "close_session":
        setMessage("close-session-from-header");
        break;
      default:
        setMessage(tile.actionKey ?? tile.tileType);
    }
  }

  function handleTile(tile: PosDashboardTile) {
    if (tile.tileType === "product" && tile.itemId) {
      addItem(tile.itemId);
      return;
    }
    if (tile.tileType === "info") {
      const label = getPosTileLabel(tile, locale);
      if (isRestaurantMode && /table|hall|counter/i.test(label)) {
        setScreenId("tables");
        setMessage(`Restaurant table selection: ${label}`);
      }
      return;
    }
    if (tile.tileType === "navigation" && tile.targetScreenId) {
      navigateToScreen(tile.targetScreenId);
      return;
    }
    if (tile.tileType === "category" && tile.categoryId) {
      setCollectionFilterId(null);
      setCategoryFilterId(tile.categoryId);
      const category = categories.find((entry) => entry.id === tile.categoryId);
      openDynamicProductGrid({
        type: "category",
        id: tile.categoryId,
        label: category ? getCategoryLabel(category, locale) : getPosTileLabel(tile, locale),
        imageUrl:
          getBrowserImageSource(tile.visual?.imageUrl) ??
          getCategoryImageSource(category),
        fallbackColor: getTileBackgroundColor(tile),
      });
      return;
    }
    if (tile.tileType === "collection" && tile.productGroupId) {
      setCategoryFilterId(null);
      setCollectionFilterId(tile.productGroupId);
      const group = productGroups.find((entry) => entry.id === tile.productGroupId);
      openDynamicProductGrid({
        type: "collection",
        id: tile.productGroupId,
        label: group?.name ?? getPosTileLabel(tile, locale),
        imageUrl: getBrowserImageSource(tile.visual?.imageUrl),
        fallbackColor: getTileBackgroundColor(tile),
      });
      return;
    }
    if (tile.tileType === "action" || tile.tileType === "payment") {
      runTileAction(tile);
    }
  }

  function handleBarcode() {
    const term = barcode.trim();
    if (!term) return;
    const match = findPosRuntimeBarcodeItem(items, term);
    if (!match) {
      setMessage(t("scanNotFound"));
      return;
    }

    setMessage(null);
    addItem(match.id, { keepProductGridOpen: true });
    setBarcode("");
  }

  function buildCartLineInputs() {
    return cartLines.map((line) => ({
      itemId: line.itemId,
      quantity: Number(line.quantity),
      manualUnitPrice: Boolean(line.manualUnitPrice),
      unitPrice: line.unitPrice ? Number(line.unitPrice) : undefined,
      manualDiscount: Boolean(line.manualDiscount),
      discountType: line.discountType,
      discountValue: Number(line.discountValue || 0),
      sourceInventoryLocationId: line.sourceInventoryLocationId ?? null,
      note: line.behaviorMetadata?.note ?? line.variantLabel ?? undefined,
      behaviorMetadata: line.behaviorMetadata,
    }));
  }

  function requireRestaurantTableSelection() {
    if (
      isRestaurantMode &&
      restaurantServiceMode === "dine_in" &&
      !selectedRestaurantTableId
    ) {
      setMessage("Select a table for dine-in orders.");
      return false;
    }
    return true;
  }

  function saveRestaurantOrder() {
    if (cartLines.length === 0) {
      setMessage(t("emptyCart"));
      return;
    }
    if (!requireRestaurantTableSelection()) return;

    startTransition(async () => {
      const result = await saveRestaurantOrderAction({
        locale,
        tenantId,
        values: {
          terminalId: terminal.id,
          registerSessionId: session?.id ?? null,
          customerId: selectedCustomerId || null,
          restaurantOrderId: activeRestaurantOrderId,
          serviceMode: restaurantServiceMode,
          tableId:
            restaurantServiceMode === "dine_in"
              ? selectedRestaurantTableId || null
              : null,
          orderNote: restaurantOrderNote,
          cartPayload: {
            lines: buildCartLineInputs(),
            totals,
          },
        },
      });

      if (result?.status === "error") {
        setMessage(result.message);
        return;
      }

      setActiveRestaurantOrderId(result.restaurantOrderId);
      setCartLines([]);
      setRestaurantOrderNote("");
      setMessage(
        result.kitchenTicketId
          ? "Restaurant order saved. Kitchen ticket placeholder queued."
          : "Restaurant order saved.",
      );
    });
  }

  function resumeRestaurantOrder(order: RestaurantOrderRecord) {
    const payload = order.cart_payload;
    setCartLines(
      payload.lines.map((line) => ({
        itemId: line.itemId,
        quantity: line.quantity,
        manualUnitPrice: line.manualUnitPrice,
        unitPrice: typeof line.unitPrice === "number" ? String(line.unitPrice) : "",
        manualDiscount: line.manualDiscount,
        discountType: line.discountType ?? "fixed",
        discountValue: String(line.discountValue ?? 0),
        sourceInventoryLocationId: line.sourceInventoryLocationId ?? null,
        variantLabel: line.note ?? null,
        behaviorMetadata: line.behaviorMetadata,
      })),
    );
    setSelectedCustomerId(payload.customerId ?? order.customer_id ?? "");
    setRestaurantServiceMode(order.service_mode);
    setSelectedRestaurantTableId(order.table_id ?? "");
    const table = restaurantTables.find((entry) => entry.id === order.table_id);
    setSelectedRestaurantHallId(table?.hall_id ?? "");
    setRestaurantOrderNote(order.order_note ?? payload.note ?? "");
    setActiveRestaurantOrderId(order.id);
    focusOperationalTab("cart");
    setMessage("Restaurant order loaded.");
  }

  async function completeSale() {
    setMessage(null);
    if (!requireRestaurantTableSelection()) return;
    // Re-price on the server right before charging, so the amount is exactly what the sale will record.
    const priced = await previewPosCartAction({
      tenantId,
      values: { customerId: selectedCustomerId || null, locale, lines: buildCartLineInputs() },
    });
    if (priced.status !== "success") {
      setMessage(priced.message);
      return;
    }
    const saleTotal = priced.totals.total;
    const tendered =
      paymentMethod === "cash"
        ? Number(tenderedAmount || paymentAmount || saleTotal)
        : saleTotal;
    const paymentForValidation = {
      method: paymentMethod,
      amount: paymentMethod === "cash" ? saleTotal : tendered,
      tenderedAmount: tendered,
    };
    const paymentValidation = validateSinglePosPayment({
      payment: paymentForValidation,
      total: saleTotal,
    });
    if (!paymentValidation.valid) {
      setMessage(paymentValidation.reason);
      return;
    }
    focusOperationalTab("payment");
    const previewLines = cartDetailed.map((line) => ({
      description: line.displayName,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      lineTotal: line.lineTotal,
    }));
    const result = await completePosSaleAction({
      locale,
      tenantId,
      values: {
        terminalId: terminal.id,
        registerSessionId: session?.id ?? null,
        customerId: selectedCustomerId || null,
        locale,
        note: selectedRestaurantTableLabel
          ? `Table: ${selectedRestaurantTableLabel}. ${restaurantOrderNote}`.trim()
          : restaurantOrderNote,
        restaurantContext: isRestaurantMode
          ? {
              serviceMode: restaurantServiceMode,
              tableId:
                restaurantServiceMode === "dine_in"
                  ? selectedRestaurantTableId || null
                  : null,
              restaurantOrderId: activeRestaurantOrderId,
              orderNote: restaurantOrderNote,
            }
          : undefined,
        lines: buildCartLineInputs(),
        payments: [
          {
            method: paymentMethod,
            amount: paymentValidation.paid,
            tenderedAmount: paymentValidation.tendered,
          },
        ],
      },
    });

    if (result?.status === "error") {
      setMessage(result.message);
      return;
    }

    if (result?.status === "success" && result.receipt) {
      const receipt = result.receipt;
      setLastReceiptId(result.salesDocumentId);
      setReceiptPreview({
        receiptId: result.salesDocumentId,
        documentNumber: receipt.documentNumber,
        issueDate: receipt.issueDate,
        terminalName: receipt.terminal.name,
        lines: receipt.lines.length
          ? receipt.lines.map((line) => ({
              description: line.description,
              quantity: line.quantity,
              unitPrice: line.unitPrice,
              lineTotal: line.lineTotal,
            }))
          : previewLines,
        totals: receipt.totals,
        paymentMethod,
        paid: receipt.totals.paid,
        amountTendered: receipt.totals.tendered,
        changeDue: receipt.totals.changeDue,
        branchName: branchLabel,
        cashierName: cashierLabel,
        customerName: selectedCustomer?.display_name ?? null,
      });
      setCartLines([]);
      // The next sale starts as walk-in; keeping the customer booked it to the previous buyer.
      setSelectedCustomerId("");
      setActiveRestaurantOrderId(null);
      setPaymentAmount("");
      setTenderedAmount("");
      setActiveOperationalTab("cart");
      setMobilePanel("cart");
      setMessage(
        result.drawerAction
          ? `${t("saleCompleted")} ${t("drawerRequested")}`
          : t("saleCompleted"),
      );
    }
  }

  function holdCurrentSale() {
    if (cartLines.length === 0) {
      setMessage(t("emptyCart"));
      return;
    }

    startTransition(async () => {
      const result = await holdPosSaleAction({
        locale,
        tenantId,
        values: {
          terminalId: terminal.id,
          registerSessionId: session?.id ?? null,
          customerId: selectedCustomerId || null,
          note: holdNote,
          cartPayload: {
            lines: buildCartLineInputs(),
            totals,
          },
        },
      });

      if (result?.status === "error") {
        setMessage(result.message);
        return;
      }

      if (result?.status === "success" && result.heldSale) {
        const heldSale = result.heldSale;
        setLocalHeldSales((current) => [heldSale, ...current]);
      }
      setCartLines([]);
      setSelectedCustomerId("");
      setHoldNote("");
      setMobilePanel("cart");
      setMessage(t("saleHeld"));
    });
  }

  function resumeHeldSale(heldSale: PosHeldSaleRecord) {
    startTransition(async () => {
      const result = await resumeHeldPosSaleAction({
        locale,
        tenantId,
        values: { heldSaleId: heldSale.id, reason: "" },
      });
      if (result?.status === "error") {
        setMessage(result.message);
        return;
      }
      const payload = result.cartPayload as PosHeldSaleRecord["cart_payload"];
      setCartLines(
        payload.lines.map((line) => ({
          itemId: line.itemId,
          quantity: line.quantity,
          manualUnitPrice: line.manualUnitPrice,
          unitPrice:
            typeof line.unitPrice === "number" ? String(line.unitPrice) : "",
          manualDiscount: line.manualDiscount,
          discountType: line.discountType ?? "fixed",
          discountValue: String(line.discountValue ?? 0),
          sourceInventoryLocationId: line.sourceInventoryLocationId ?? null,
          variantLabel: line.note ?? null,
          behaviorMetadata: line.behaviorMetadata,
        })),
      );
      setSelectedCustomerId(payload.customerId ?? "");
      setLocalHeldSales((current) =>
        current.filter((entry) => entry.id !== heldSale.id),
      );
      setActiveOperationalTab("cart");
      setMobilePanel("cart");
      setMessage(t("heldSaleResumed"));
    });
  }

  function cancelHeldSale(heldSale: PosHeldSaleRecord) {
    startTransition(async () => {
      const result = await cancelHeldPosSaleAction({
        locale,
        tenantId,
        values: { heldSaleId: heldSale.id, reason: "Canceled from POS" },
      });
      if (result?.status === "error") {
        setMessage(result.message);
        return;
      }
      setLocalHeldSales((current) =>
        current.filter((entry) => entry.id !== heldSale.id),
      );
      setMessage(t("heldSaleCanceled"));
    });
  }

  function renderProductButton(item: ItemRecord) {
    const hasVariants = Boolean(item.pos_variant_options?.length);
    const isBundle = item.item_type === "bundle" || Boolean(item.pos_bundle_config);
    const productImage = getBrowserImageSource(item.image_path);
    const fallbackImage = productImage ?? dynamicProductMode?.imageUrl ?? null;
    const fallbackColor =
      dynamicProductMode?.fallbackColor ??
      getStableTileColor(item.category_id || item.id);
    return (
      <button
        key={item.id}
        type="button"
        onClick={() =>
          hasVariants
            ? setVariantSelectionItem(item)
            : addItem(item.id, { keepProductGridOpen: Boolean(dynamicProductMode && isRestaurantMode) })
        }
        onContextMenu={(event) => {
          event.preventDefault();
          if (canManageProducts) setMessage(`Edit Product: ${getItemLabel(item, locale)}`);
        }}
        className="group relative min-h-32 overflow-hidden rounded-[22px] border border-[var(--border)] text-left text-white transition-colors hover:brightness-105"
        style={{ backgroundColor: fallbackColor }}
      >
        {fallbackImage ? (
          <img
            alt=""
            src={fallbackImage}
            className="absolute inset-0 size-full object-cover opacity-80"
          />
        ) : null}
        <div className={`relative h-full p-4 ${fallbackImage ? "bg-black/35 text-white" : ""}`}>
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs uppercase tracking-[0.18em] opacity-80">
              {item.sku}
            </div>
            <div className="flex flex-wrap justify-end gap-1 text-[10px] font-semibold uppercase">
              {item.is_pos_favorite ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900">Favorite</span> : null}
              {item.is_daily_special ? <span className="rounded-full bg-rose-100 px-2 py-0.5 text-rose-900">Daily Special</span> : null}
            </div>
          </div>
          <div className="mt-3 text-base font-semibold">{getItemLabel(item, locale)}</div>
          <div className="mt-2 text-sm opacity-85">
            {formatCurrency(Number(item.base_price), locale, "CHF")}
          </div>
          {item.track_inventory ? (
            <div className="mt-2 text-xs opacity-75">Stock tracked</div>
          ) : null}
          {item.requires_weight_prompt || item.is_weighted_item ? (
            <div className="mt-2 text-xs opacity-75">Prompt quantity/weight</div>
          ) : null}
          {hasVariants ? (
            <div className="mt-2 text-xs opacity-75">Variant selection popup</div>
          ) : null}
          {isBundle ? (
            <div className="mt-2 text-xs opacity-75">Meal Deal bundle placeholder</div>
          ) : null}
          {canManageProducts ? (
            <div className="mt-3 hidden flex-wrap gap-1 text-[10px] group-hover:flex">
              <span className="rounded-full bg-white/85 px-2 py-0.5 text-[#0f172a]">Edit Product</span>
              <span className="rounded-full bg-white/85 px-2 py-0.5 text-[#0f172a]">Deactivate</span>
              <span className="rounded-full bg-white/85 px-2 py-0.5 text-[#0f172a]">Mark Favorite</span>
              <span className="rounded-full bg-white/85 px-2 py-0.5 text-[#0f172a]">Daily Special</span>
              <span className="rounded-full bg-white/85 px-2 py-0.5 text-[#0f172a]">Hide from POS</span>
            </div>
          ) : null}
        </div>
      </button>
    );
  }

  function renderLayoutTile(tile: PosDashboardTile) {
    if (tile.tileType === "navigation" && tile.targetScreenId) {
      return (
        <button key={tile.id} type="button" onClick={() => handleTile(tile)} className="min-h-28 rounded-[22px] border border-[var(--border)] px-4 py-3 text-left text-base font-semibold" style={{ backgroundColor: getTileBackgroundColor(tile), color: getTileTextColor(tile) }}>
          {tile.visual?.showLabel === false ? null : getPosTileLabel(tile, locale)}
        </button>
      );
    }
    if (tile.tileType === "product" && tile.itemId) {
      const item = items.find((entry) => entry.id === tile.itemId);
      if (!item) return null;
      const imageSource = getPosTileImageSource({ tile, item });
      return (
        <button key={tile.id} type="button" onClick={() => handleTile(tile)} className="relative min-h-28 overflow-hidden rounded-[22px] border border-[#d6e3f2] px-4 py-3 text-left" style={{ backgroundColor: getTileBackgroundColor(tile), color: getTileTextColor(tile) }}>
          {imageSource ? <img alt="" src={imageSource} className="absolute inset-0 size-full opacity-75" style={{ objectFit: getTileImageObjectFit(tile) }} /> : null}
          <div className="relative rounded-xl bg-black/35 p-2 text-white">
            <div className="text-xs uppercase tracking-[0.18em]">{item.sku}</div>
            {tile.visual?.showLabel === false ? null : <div className="mt-3 text-lg font-semibold">{getPosTileLabel(tile, locale)}</div>}
            {tile.visual?.showPrice === false || tile.showPrice === false ? null : <div className="mt-2 text-sm">{formatCurrency(Number(item.base_price), locale, "CHF")}</div>}
          </div>
        </button>
      );
    }
    if (tile.tileType === "category" && tile.categoryId) {
      const category = categories.find((entry) => entry.id === tile.categoryId);
      const indicators = getCategoryProductIndicators({ items, categoryId: tile.categoryId });
      return (
        <button key={tile.id} type="button" onClick={() => handleTile(tile)} className="min-h-28 rounded-[22px] border border-[#e5dac2] px-4 py-3 text-left" style={{ backgroundColor: getTileBackgroundColor(tile), color: getTileTextColor(tile) }}>
          <div className="text-xs uppercase tracking-[0.18em] opacity-80">Category</div>
          {tile.visual?.showLabel === false ? null : <div className="mt-3 text-lg font-semibold">{getPosTileLabel(tile, locale)}</div>}
          <div className="mt-2 text-sm opacity-90">{category ? getCategoryLabel(category, locale) : "Missing category"}</div>
          <div className="mt-3 flex flex-wrap gap-1 text-[10px] font-semibold uppercase">
            <span className="rounded-full bg-white/85 px-2 py-0.5 text-[#0f172a]">{indicators.productCount} products</span>
            {indicators.specialsCount ? <span className="rounded-full bg-white/85 px-2 py-0.5 text-[#0f172a]">{indicators.specialsCount} specials</span> : null}
            {indicators.favoriteCount ? <span className="rounded-full bg-white/85 px-2 py-0.5 text-[#0f172a]">{indicators.favoriteCount} favorites</span> : null}
          </div>
        </button>
      );
    }
    if (tile.tileType === "collection" && tile.productGroupId) {
      const group = productGroups.find((entry) => entry.id === tile.productGroupId);
      return (
        <button key={tile.id} type="button" onClick={() => handleTile(tile)} className="min-h-28 rounded-[22px] border border-[#d8ead8] px-4 py-3 text-left" style={{ backgroundColor: getTileBackgroundColor(tile), color: getTileTextColor(tile) }}>
          <div className="text-xs uppercase tracking-[0.18em] opacity-80">Collection</div>
          {tile.visual?.showLabel === false ? null : <div className="mt-3 text-lg font-semibold">{getPosTileLabel(tile, locale)}</div>}
          <div className="mt-2 text-sm opacity-90">{group?.name ?? "Missing group"}</div>
        </button>
      );
    }
    if (tile.tileType === "action" || tile.tileType === "payment") {
      return (
        <button key={tile.id} type="button" onClick={() => handleTile(tile)} className="min-h-28 rounded-[22px] border border-[#d5d5e8] px-4 py-3 text-left" style={{ backgroundColor: getTileBackgroundColor(tile), color: getTileTextColor(tile) }}>
          <div className="text-xs uppercase tracking-[0.18em] opacity-80">{tile.tileType === "payment" ? "Payment" : "Action"}</div>
          {tile.visual?.showLabel === false ? null : <div className="mt-3 text-lg font-semibold">{getPosTileLabel(tile, locale)}</div>}
          <div className="mt-2 text-sm opacity-90">{tile.visual?.icon || tile.icon || tile.actionKey}</div>
        </button>
      );
    }
    return (
      <div key={tile.id} className="min-h-28 rounded-[22px] border border-dashed border-[var(--border)] bg-white px-4 py-3">
        <div className="text-base font-semibold">{getPosTileLabel(tile, locale)}</div>
      </div>
    );
  }

  function renderCartBehaviorDetails(line: PosRuntimeCartLineDetail) {
    const metadata = line.behaviorMetadata;
    if (!metadata) return null;

    const details = [
      metadata.note ? `Note: ${metadata.note}` : null,
      metadata.enteredWeight ? `Weight: ${metadata.enteredWeight} ${line.unit}` : null,
      metadata.serialNumber ? `Serial: ${metadata.serialNumber}` : null,
      metadata.imei ? `IMEI: ${metadata.imei}` : null,
      metadata.batchNumber ? `Batch: ${metadata.batchNumber}` : null,
      metadata.expiryDate ? `Expiry: ${metadata.expiryDate}` : null,
    ].filter(Boolean);

    return (
      <div className="mt-3 flex flex-wrap gap-1 text-xs">
        {metadata.kitchenRequired ? (
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-900">
            Kitchen{metadata.kitchenStation ? `: ${metadata.kitchenStation}` : ""}
          </span>
        ) : null}
        {metadata.modifierPlaceholder ? (
          <span className="rounded-full bg-sky-100 px-2 py-0.5 font-semibold text-sky-900">
            Modifiers
          </span>
        ) : null}
        {metadata.ageConfirmed ? (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">
            Age confirmed
          </span>
        ) : null}
        {details.map((detail) => (
          <span
            key={detail}
            className="rounded-full bg-white/15 px-2 py-0.5 text-white/80"
          >
            {detail}
          </span>
        ))}
      </div>
    );
  }

  const pendingAgeInstruction = pendingBehaviorPrompt?.instructions.find(
    (
      instruction,
    ): instruction is Extract<
      PosItemBehaviorInstruction,
      { type: "prompt_age_confirmation" }
    > => instruction.type === "prompt_age_confirmation",
  );
  const pendingWeightInstruction = pendingBehaviorPrompt?.instructions.find(
    (
      instruction,
    ): instruction is Extract<
      PosItemBehaviorInstruction,
      { type: "prompt_weight" }
    > => instruction.type === "prompt_weight",
  );
  const hasPendingQuantityPrompt = Boolean(
    pendingBehaviorPrompt?.instructions.some(
      (instruction) => instruction.type === "prompt_quantity",
    ),
  );
  const hasPendingNotePrompt = Boolean(
    pendingBehaviorPrompt?.instructions.some(
      (instruction) => instruction.type === "prompt_note",
    ),
  );
  const hasPendingSerialPrompt = Boolean(
    pendingBehaviorPrompt?.instructions.some(
      (instruction) =>
        instruction.type === "prompt_serial" &&
        instruction.field === "serial_number",
    ),
  );
  const hasPendingImeiPrompt = Boolean(
    pendingBehaviorPrompt?.instructions.some(
      (instruction) =>
        instruction.type === "prompt_serial" && instruction.field === "imei",
    ),
  );
  const hasPendingBatchExpiryPrompt = Boolean(
    pendingBehaviorPrompt?.instructions.some(
      (instruction) => instruction.type === "prompt_batch_expiry",
    ),
  );
  const hasPendingModifierPrompt = Boolean(
    pendingBehaviorPrompt?.instructions.some(
      (instruction) => instruction.type === "prompt_modifier_placeholder",
    ),
  );
  const pendingKitchenInstruction = pendingBehaviorPrompt?.instructions.find(
    (instruction) => instruction.type === "mark_kitchen_required",
  );

  return (
    <div className="pos-register-shell flex min-h-screen flex-col overflow-hidden bg-[var(--background)]">
      <header className="sticky top-0 z-30 shrink-0 border-b border-[var(--border)] bg-[var(--background)]/95 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 md:px-4">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full bg-[var(--muted)] px-3 py-1 font-medium">{branchLabel}</span>
            <span className="rounded-full bg-[var(--muted)] px-3 py-1 font-medium">{terminal.name}</span>
            <span className="rounded-full bg-[var(--muted)] px-3 py-1 font-medium">{cashierLabel}</span>
            <span className="rounded-full bg-[var(--muted)] px-3 py-1 font-medium">{session ? t("sessionOpen") : t("noSessionRequired")}</span>
            {selectedRestaurantTableLabel ? (
              <span className="rounded-full bg-emerald-100 px-3 py-1 font-medium text-emerald-900">{selectedRestaurantTableLabel}</span>
            ) : null}
            <ClientClock locale={locale} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canOpenManagerMenu ? <Button type="button" variant="secondary" onClick={openManagerMenu}><Shield className="size-4" />{t("managerMenu")}</Button> : null}
            <Button type="button" variant="secondary" onClick={toggleFullscreen}>{isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}{isFullscreen ? t("exitFullscreen") : t("enterFullscreen")}</Button>
            <Button type="button" variant="secondary" onClick={exitPos}><ArrowLeft className="size-4" />Exit POS</Button>
          </div>
        </div>
        {message ? <div className="border-t border-[var(--border)] px-4 py-2 text-sm text-[var(--muted-foreground)]">{message}</div> : null}
      </header>

      {variantSelectionItem ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-[22px] bg-white p-5 shadow-panel">
            <div className="text-sm uppercase tracking-[0.18em] text-[var(--muted-foreground)]">Variant</div>
            <div className="mt-1 text-xl font-semibold">{getItemLabel(variantSelectionItem, locale)}</div>
            <div className="mt-4 grid gap-2">
              {(variantSelectionItem.pos_variant_options ?? []).map((variant) => (
                <Button
                  key={variant.id}
                  type="button"
                  variant="secondary"
                  className="justify-between"
                  onClick={() => {
                    const variantLabel = variant.label[locale] || variant.label.en;
                    const variantPrice =
                      Number(variantSelectionItem.base_price) +
                      Number(variant.priceDelta ?? 0);
                    addItem(variantSelectionItem.id, {
                      keepProductGridOpen: Boolean(dynamicProductMode && isRestaurantMode),
                      unitPrice: variantPrice,
                      variantId: variant.id,
                      variantLabel,
                    });
                    setMessage(`Variant selected: ${variantLabel}`);
                    setVariantSelectionItem(null);
                  }}
                >
                  <span>{variant.label[locale] || variant.label.en}</span>
                  {variant.priceDelta ? (
                    <span>{formatCurrency(Number(variant.priceDelta), locale, "CHF")}</span>
                  ) : null}
                </Button>
              ))}
            </div>
            <Button
              type="button"
              variant="ghost"
              className="mt-4 w-full"
              onClick={() => setVariantSelectionItem(null)}
            >
              Return
            </Button>
          </div>
        </div>
      ) : null}

      {pendingBehaviorPrompt ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[22px] bg-white p-5 shadow-panel">
            <div className="text-sm uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
              POS behavior
            </div>
            <div className="mt-1 text-xl font-semibold">
              {getItemLabel(pendingBehaviorPrompt.item, locale)}
            </div>
            <div className="mt-5 space-y-4">
              {pendingAgeInstruction ? (
                <label className="flex items-start gap-3 rounded-2xl border border-[var(--border)] p-4 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1 size-5"
                    checked={behaviorAgeConfirmed}
                    onChange={(event) =>
                      setBehaviorAgeConfirmed(event.target.checked)
                    }
                  />
                  <span>
                    I confirm customer meets the age requirement
                    {pendingAgeInstruction.minimumAge
                      ? ` (${pendingAgeInstruction.minimumAge}+)`
                      : ""}
                    .
                  </span>
                </label>
              ) : null}

              {hasPendingSerialPrompt ? (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Serial number</label>
                  <Input
                    value={behaviorSerialNumber}
                    onChange={(event) =>
                      setBehaviorSerialNumber(event.target.value)
                    }
                  />
                </div>
              ) : null}

              {hasPendingImeiPrompt ? (
                <div className="space-y-2">
                  <label className="text-sm font-medium">IMEI</label>
                  <Input
                    value={behaviorImei}
                    onChange={(event) => setBehaviorImei(event.target.value)}
                  />
                </div>
              ) : null}

              {hasPendingBatchExpiryPrompt ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {pendingBehaviorPrompt.item.requires_batch_number ? (
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Batch number</label>
                      <Input
                        value={behaviorBatchNumber}
                        onChange={(event) =>
                          setBehaviorBatchNumber(event.target.value)
                        }
                      />
                    </div>
                  ) : null}
                  {pendingBehaviorPrompt.item.requires_expiry_date ? (
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Expiry date</label>
                      <Input
                        type="date"
                        value={behaviorExpiryDate}
                        onChange={(event) =>
                          setBehaviorExpiryDate(event.target.value)
                        }
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}

              {pendingWeightInstruction || hasPendingQuantityPrompt ? (
                <div className="space-y-2">
                  <label className="text-sm font-medium">
                    {pendingWeightInstruction
                      ? `Weight${pendingWeightInstruction.unitLabel ? ` (${pendingWeightInstruction.unitLabel})` : ""}`
                      : "Quantity"}
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="0.001"
                    inputMode="decimal"
                    value={behaviorQuantity}
                    onChange={(event) => setBehaviorQuantity(event.target.value)}
                  />
                </div>
              ) : null}

              {hasPendingNotePrompt ? (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Note</label>
                  <textarea
                    className="min-h-24 w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--ring)]"
                    value={behaviorNote}
                    onChange={(event) => setBehaviorNote(event.target.value)}
                  />
                </div>
              ) : null}

              {hasPendingModifierPrompt ? (
                <label className="flex items-start gap-3 rounded-2xl border border-[var(--border)] p-4 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1 size-5"
                    checked={behaviorModifierConfirmed}
                    onChange={(event) =>
                      setBehaviorModifierConfirmed(event.target.checked)
                    }
                  />
                  <span>Modifiers will be configured in a later phase.</span>
                </label>
              ) : null}

              {pendingKitchenInstruction?.type === "mark_kitchen_required" ? (
                <div className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-950">
                  Kitchen ticket placeholder will be attached
                  {pendingKitchenInstruction.station
                    ? ` for ${pendingKitchenInstruction.station}`
                    : ""}
                  .
                </div>
              ) : null}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button type="button" variant="secondary" onClick={resetBehaviorPrompt}>
                Cancel
              </Button>
              <Button type="button" onClick={confirmBehaviorPrompt}>
                Continue
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <main className="pos-register-main min-h-0 flex-1 overflow-y-auto p-2 md:p-3 lg:overflow-hidden lg:p-4">
        <div className="pos-register-layout grid min-h-0 gap-4 lg:h-full lg:grid-cols-[minmax(0,3fr)_minmax(360px,420px)]">
          <section id="pos-products" className="pos-products min-w-0 space-y-4 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
            <Card className="border-white/70 bg-white/92 shadow-panel">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle>{t("browseTitle")}</CardTitle>
                    <p className="text-sm text-[var(--muted-foreground)]">{terminal.name} - {t("sessionOpen")}</p>
                  </div>
                  {session ? <Link href={buildLocalePath(locale, `/pos/terminal/${terminal.id}/close`) as Route} className={buttonVariants({ variant: "secondary" })}>{t("closeRegister")}</Link> : null}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(280px,320px)]">
                  <div className="relative"><Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-[var(--muted-foreground)]" /><Input className="pl-10" placeholder={t("searchPlaceholder")} value={search} onChange={(event) => setSearch(event.target.value)} /></div>
                  <div className="relative"><ScanLine className="pointer-events-none absolute left-3 top-3.5 size-4 text-[var(--muted-foreground)]" /><Input className="pl-10" placeholder={t("barcodePlaceholder")} value={barcode} onChange={(event) => setBarcode(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); handleBarcode(); } }} /></div>
                </div>
                {!dynamicProductMode && activeScreen ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {screenStack.length > 0 ? (
                        <Button variant="secondary" onClick={goBack}>
                          <ChevronLeft className="size-4" />
                          Back
                        </Button>
                      ) : null}
                      <Button variant="ghost" size="icon" onClick={goHome}>
                        <Home className="size-4" />
                      </Button>
                      {layoutTabs.map((tab) => (
                        <Button
                          key={tab.id}
                          variant={tab.targetScreenId === screenId ? "default" : "secondary"}
                          onClick={() => {
                            setCategoryFilterId(null);
                            setCollectionFilterId(null);
                            setDynamicProductMode(null);
                            setLiveProductItems(null);
                            setScreenStack([]);
                            setScreenId(tab.targetScreenId);
                          }}
                        >
                          {tab.label[locale] || tab.label.en}
                        </Button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                      {(activeScreen?.regions ?? []).flatMap((region) =>
                        (region.tileGroups ?? [])
                          .filter(isPosTileGroupVisible)
                          .flatMap((group) => group.tiles)
                          .filter(isPosTileVisible)
                          .map((tile) => renderLayoutTile(tile)),
                      )}
                    </div>
                  </div>
                ) : null}
                {dynamicProductMode ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--muted)] px-3 py-2 text-sm">
                      <div>
                        <div className="font-semibold">{dynamicProductMode.label}</div>
                        <div className="text-[var(--muted-foreground)]">
                          {isLoadingDynamicProducts ? "Refreshing products..." : "Dynamic product grid"}
                        </div>
                      </div>
                      <Button size="sm" variant="secondary" onClick={closeDynamicProductGrid}>
                        <ChevronLeft className="size-4" />
                        Return
                      </Button>
                    </div>
                    {visibleItems.length === 0 && !isLoadingDynamicProducts ? (
                      <div className="rounded-[22px] border border-dashed border-[var(--border)] bg-white p-6 text-sm">
                        <div className="font-semibold">No products assigned.</div>
                        <div className="mt-2 text-[var(--muted-foreground)]">
                          Products added to this category or smart group appear here automatically.
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2">
                          {canManageProducts ? (
                            <Link href={buildLocalePath(locale, "/catalog/items/new") as Route} className={buttonVariants()}>
                              Add Product
                            </Link>
                          ) : null}
                          <Button type="button" variant="secondary" onClick={closeDynamicProductGrid}>
                            Return
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                        {visibleItems.map((item) => renderProductButton(item))}
                      </div>
                    )}
                  </div>
                ) : null}
                {false && !dynamicProductMode && activeScreen ? <div className="space-y-4"><div className="flex flex-wrap items-center gap-2">{screenStack.length > 0 ? <Button variant="secondary" onClick={goBack}><ChevronLeft className="size-4" />Back</Button> : null}<Button variant="ghost" size="icon" onClick={goHome}><Home className="size-4" /></Button>{layoutTabs.map((tab) => <Button key={tab.id} variant={tab.targetScreenId === screenId ? "default" : "secondary"} onClick={() => { setCategoryFilterId(null); setCollectionFilterId(null); setScreenStack([]); setScreenId(tab.targetScreenId); }}>{tab.label[locale] || tab.label.en}</Button>)}</div>{categoryFilterId || collectionFilterId ? <div className="flex items-center justify-between rounded-xl bg-[var(--muted)] px-3 py-2 text-sm"><span>{categoryFilterId ? categories.find((category) => category.id === categoryFilterId) ? `Category: ${getCategoryLabel(categories.find((category) => category.id === categoryFilterId)!, locale)}` : "Category filter" : productGroups.find((group) => group.id === collectionFilterId)?.name ?? "Collection filter"}</span><Button size="sm" variant="ghost" onClick={() => { setCategoryFilterId(null); setCollectionFilterId(null); }}>Clear</Button></div> : null}<div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{(activeScreen?.regions ?? []).flatMap((region) => (region.tileGroups ?? []).filter(isPosTileGroupVisible).flatMap((group) => group.tiles).filter(isPosTileVisible).map((tile) => { if (tile.tileType === "navigation" && tile.targetScreenId) { return <button key={tile.id} type="button" onClick={() => handleTile(tile)} className="min-h-28 rounded-[22px] border border-[var(--border)] px-4 py-3 text-left text-base font-semibold" style={{ backgroundColor: getTileBackgroundColor(tile), color: getTileTextColor(tile) }}>{tile.visual?.showLabel === false ? null : getPosTileLabel(tile, locale)}</button>; } if (tile.tileType === "product" && tile.itemId) { const item = items.find((entry) => entry.id === tile.itemId); if (!item) return null; const imageSource = getPosTileImageSource({ tile, item }); return <button key={tile.id} type="button" onClick={() => handleTile(tile)} className="relative min-h-28 overflow-hidden rounded-[22px] border border-[#d6e3f2] px-4 py-3 text-left" style={{ backgroundColor: getTileBackgroundColor(tile), color: getTileTextColor(tile) }}>{imageSource ? <img alt="" src={imageSource} className="absolute inset-0 size-full opacity-75" style={{ objectFit: getTileImageObjectFit(tile) }} /> : null}<div className="relative rounded-xl bg-black/35 p-2 text-white"><div className="text-xs uppercase tracking-[0.18em]">{item.sku}</div>{tile.visual?.showLabel === false ? null : <div className="mt-3 text-lg font-semibold">{getPosTileLabel(tile, locale)}</div>}{tile.visual?.showPrice === false || tile.showPrice === false ? null : <div className="mt-2 text-sm">{formatCurrency(Number(item.base_price), locale, "CHF")}</div>}</div></button>; } if (tile.tileType === "category" && tile.categoryId) { const category = categories.find((entry) => entry.id === tile.categoryId); return <button key={tile.id} type="button" onClick={() => handleTile(tile)} className="min-h-28 rounded-[22px] border border-[#e5dac2] px-4 py-3 text-left" style={{ backgroundColor: getTileBackgroundColor(tile), color: getTileTextColor(tile) }}><div className="text-xs uppercase tracking-[0.18em] opacity-80">Category</div>{tile.visual?.showLabel === false ? null : <div className="mt-3 text-lg font-semibold">{getPosTileLabel(tile, locale)}</div>}<div className="mt-2 text-sm opacity-90">{category ? getCategoryLabel(category, locale) : "Missing category"}</div></button>; } if (tile.tileType === "collection" && tile.productGroupId) { const group = productGroups.find((entry) => entry.id === tile.productGroupId); return <button key={tile.id} type="button" onClick={() => handleTile(tile)} className="min-h-28 rounded-[22px] border border-[#d8ead8] px-4 py-3 text-left" style={{ backgroundColor: getTileBackgroundColor(tile), color: getTileTextColor(tile) }}><div className="text-xs uppercase tracking-[0.18em] opacity-80">Collection</div>{tile.visual?.showLabel === false ? null : <div className="mt-3 text-lg font-semibold">{getPosTileLabel(tile, locale)}</div>}<div className="mt-2 text-sm opacity-90">{group?.name ?? "Missing group"}</div></button>; } if (tile.tileType === "action" || tile.tileType === "payment") { return <button key={tile.id} type="button" onClick={() => handleTile(tile)} className="min-h-28 rounded-[22px] border border-[#d5d5e8] px-4 py-3 text-left" style={{ backgroundColor: getTileBackgroundColor(tile), color: getTileTextColor(tile) }}><div className="text-xs uppercase tracking-[0.18em] opacity-80">{tile.tileType === "payment" ? "Payment" : "Action"}</div>{tile.visual?.showLabel === false ? null : <div className="mt-3 text-lg font-semibold">{getPosTileLabel(tile, locale)}</div>}<div className="mt-2 text-sm opacity-90">{tile.visual?.icon || tile.icon || tile.actionKey}</div></button>; } return <div key={tile.id} className="min-h-28 rounded-[22px] border border-dashed border-[var(--border)] bg-white px-4 py-3"><div className="text-base font-semibold">{getPosTileLabel(tile, locale)}</div></div>; }))}</div></div> : null}<div className="grid grid-cols-2 gap-3 md:grid-cols-3">{legacyBrowseItems.map((item) => <button key={item.id} type="button" onClick={() => addItem(item.id)} className="min-h-24 rounded-[22px] border border-[var(--border)] bg-white px-4 py-3 text-left transition-colors hover:bg-[var(--muted)]"><div className="text-xs uppercase tracking-[0.18em] text-[var(--muted-foreground)]">{item.sku}</div><div className="mt-2 text-base font-semibold">{getItemLabel(item, locale)}</div><div className="mt-2 text-sm text-[var(--muted-foreground)]">{formatCurrency(Number(item.base_price), locale, "CHF")}</div></button>)}</div>
              </CardContent>
            </Card>

            {isRestaurantMode ? (
              <Card className="border-white/70 bg-white/92">
                <CardHeader>
                  <CardTitle>Restaurant order</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant={restaurantServiceMode === "dine_in" ? "default" : "secondary"}
                      onClick={() => setRestaurantServiceMode("dine_in")}
                    >
                      Dine-in
                    </Button>
                    <Button
                      type="button"
                      variant={restaurantServiceMode === "takeaway" ? "default" : "secondary"}
                      onClick={() => {
                        setRestaurantServiceMode("takeaway");
                        setSelectedRestaurantTableId("");
                        setActiveRestaurantOrderId(null);
                      }}
                    >
                      Takeaway
                    </Button>
                  </div>

                  {restaurantServiceMode === "dine_in" ? (
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Hall</label>
                        <Select
                          value={selectedRestaurantHallId}
                          onChange={(event) => {
                            setSelectedRestaurantHallId(event.target.value);
                            setSelectedRestaurantTableId("");
                            setActiveRestaurantOrderId(null);
                          }}
                        >
                          <option value="">All halls</option>
                          {restaurantHalls.map((hall) => (
                            <option key={hall.id} value={hall.id}>
                              {hall.name}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Table</label>
                        <Select
                          value={selectedRestaurantTableId}
                          onChange={(event) => {
                            const tableId = event.target.value;
                            setSelectedRestaurantTableId(tableId);
                            const openOrder = activeRestaurantOrderByTableId.get(tableId);
                            setActiveRestaurantOrderId(openOrder?.id ?? null);
                          }}
                        >
                          <option value="">Select table</option>
                          {restaurantTablesForHall.map((table) => {
                            const openOrder = activeRestaurantOrderByTableId.get(table.id);
                            return (
                              <option key={table.id} value={table.id}>
                                {table.display_name ?? `Table ${table.table_number}`}
                                {openOrder ? " - open order" : ""}
                              </option>
                            );
                          })}
                        </Select>
                      </div>
                    </div>
                  ) : null}

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Order note</label>
                    <Input
                      value={restaurantOrderNote}
                      onChange={(event) => setRestaurantOrderNote(event.target.value)}
                      placeholder="Guest notes, allergies, service instructions"
                    />
                  </div>

                  {activeRestaurantOrders.length ? (
                    <div className="space-y-2">
                      <div className="text-sm font-medium">Open table orders</div>
                      <div className="grid gap-2 md:grid-cols-2">
                        {activeRestaurantOrders.slice(0, 8).map((order) => {
                          const table = restaurantTables.find(
                            (entry) => entry.id === order.table_id,
                          );
                          return (
                            <Button
                              key={order.id}
                              type="button"
                              variant={order.id === activeRestaurantOrderId ? "default" : "secondary"}
                              className="justify-between"
                              onClick={() => resumeRestaurantOrder(order)}
                            >
                              <span>
                                {order.service_mode === "takeaway"
                                  ? "Takeaway"
                                  : table?.display_name ?? table?.table_number ?? "Table"}
                              </span>
                              <span>{order.cart_payload.lines.length}</span>
                            </Button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  <Button
                    type="button"
                    className="w-full"
                    disabled={isPending || cartLines.length === 0}
                    onClick={saveRestaurantOrder}
                  >
                    Save order
                  </Button>
                </CardContent>
              </Card>
            ) : null}

            <Card className="border-white/70 bg-white/92"><CardHeader><CardTitle>{t("heldSales")}</CardTitle></CardHeader><CardContent className="space-y-3">{localHeldSales.length === 0 ? <p className="text-sm text-[var(--muted-foreground)]">{t("noHeldSales")}</p> : localHeldSales.map((heldSale) => <div key={heldSale.id} className="rounded-xl border border-[var(--border)] p-3 text-sm"><div className="font-medium"><ClientFormattedDateTime value={heldSale.held_at} locale={locale} format="time" placeholder="--:--" /></div><div className="text-[var(--muted-foreground)]">{heldSale.note || t("heldSale")}</div><div className="mt-2 text-[var(--muted-foreground)]">{heldSale.cart_payload.lines.length} {t("items")}</div><div className="mt-3 flex gap-2"><Button size="sm" type="button" onClick={() => resumeHeldSale(heldSale)}>{t("resume")}</Button><Button size="sm" type="button" variant="secondary" onClick={() => cancelHeldSale(heldSale)}>{t("cancel")}</Button></div></div>)}</CardContent></Card>
            <Card className="border-white/70 bg-white/92"><CardHeader><CardTitle>{t("salesHistory")}</CardTitle></CardHeader><CardContent className="space-y-3">{salesHistory.length === 0 ? <p className="text-sm text-[var(--muted-foreground)]">{t("noSalesHistory")}</p> : salesHistory.slice(0, 5).map((sale) => <div key={sale.id} className="rounded-xl border border-[var(--border)] p-3 text-sm"><div className="flex items-center justify-between gap-3"><div><div className="font-medium">{sale.document_number ?? sale.id}</div><div className="text-[var(--muted-foreground)]"><ClientFormattedDateTime value={sale.issued_at} locale={locale} format="time" placeholder="" />{sale.payment_method ? ` - ${sale.payment_method}` : ""}</div></div><div className="font-semibold">{formatCurrency(sale.total_amount, locale, "CHF")}</div></div><div className="mt-2 flex flex-wrap gap-2"><Link href={buildLocalePath(locale, `/pos/receipt/${sale.id}`) as Route}><Button size="sm" variant="secondary">{t("viewReceipt")}</Button></Link><Button size="sm" variant="secondary" type="button" disabled={isPending} onClick={() => reprintSelectedReceipt(sale.id)}><Printer className="size-4" />{t("reprintReceipt")}</Button><Link href={buildLocalePath(locale, "/pos/returns") as Route}><Button size="sm" variant="secondary">{t("returnItems")}</Button></Link></div></div>)}</CardContent></Card>
          </section>

          <aside id="pos-operational" className="pos-operational-panel min-w-0 space-y-4 lg:min-h-0 lg:overflow-hidden"><Card className="pos-operational-card border-[#0f172a]/10 bg-[#0f172a] text-white shadow-panel lg:flex lg:h-full lg:min-h-0 lg:flex-col"><CardHeader className="shrink-0 pb-3"><div className="flex items-center justify-between gap-3"><CardTitle>{activeOperationalTab === "cart" ? "Cart" : "Payment"}</CardTitle><div className="flex gap-2 rounded-full bg-white/10 p-1"><Button size="sm" type="button" variant={activeOperationalTab === "cart" ? "secondary" : "ghost"} onClick={() => focusOperationalTab("cart")}>Cart</Button><Button size="sm" type="button" variant={activeOperationalTab === "payment" ? "secondary" : "ghost"} onClick={() => focusOperationalTab("payment")}>Payment</Button></div></div></CardHeader><CardContent className="pos-operational-content space-y-4 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-y-auto">{activeOperationalTab === "cart" ? <><div className="shrink-0 space-y-2"><label className="text-sm font-medium">{t("customer")}</label><Select value={selectedCustomerId} onChange={(event) => setSelectedCustomerId(event.target.value)}><option value="">{t("walkInCustomer")}</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.display_name}</option>)}</Select></div><div className="pos-cart-lines space-y-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1">{cartDetailed.length === 0 ? <div className="rounded-2xl border border-dashed border-white/20 p-6 text-sm text-white/70">{t("emptyCart")}</div> : cartDetailed.map((line, index) => <div key={`${line.itemId}-${index}`} className="rounded-[22px] border border-white/10 bg-white/10 p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="font-semibold">{line.item ? getItemLabel(line.item, locale) : line.itemId}</div><div className="text-sm text-white/70">{line.item?.sku || line.itemId}</div></div><Button variant="ghost" size="icon" onClick={() => setCartLines((current) => current.filter((_, currentIndex) => currentIndex !== index))}><Trash2 className="size-4" /></Button></div><div className="mt-3 flex items-center justify-between text-sm text-white/80"><span>{line.quantity} x {formatCurrency(line.unitPrice, locale, "CHF")}</span><span>{formatCurrency(line.lineTotal, locale, "CHF")}</span></div>{renderCartBehaviorDetails(line)}</div>)}</div><div className="grid shrink-0 grid-cols-2 gap-3 text-sm"><div className="rounded-xl bg-white/10 px-4 py-3"><div className="text-white/70">{t("subtotal")}</div><div className="text-lg font-semibold">{formatCurrency(totals.subtotal, locale, "CHF")}</div></div><div className="rounded-xl bg-white/10 px-4 py-3"><div className="text-white/70">{t("total")}</div><div className="text-lg font-semibold">{formatCurrency(totals.total, locale, "CHF")}</div></div></div><div className="grid shrink-0 grid-cols-2 gap-3"><Button variant="secondary" size="lg" onClick={clearCartWithConfirmation}>{t("clearSale")}</Button><Button size="lg" disabled={isPending || cartLines.length === 0} onClick={() => focusOperationalTab("payment")}><CreditCard className="size-4" />Pay</Button></div></> : <><div className="shrink-0 space-y-2 rounded-[22px] bg-white/10 p-4"><div className="flex items-center justify-between text-sm"><span>{t("subtotal")}</span><span>{formatCurrency(totals.subtotal, locale, "CHF")}</span></div><div className="flex items-center justify-between text-sm"><span>{t("discount")}</span><span>{formatCurrency(totals.discount, locale, "CHF")}</span></div><div className="flex items-center justify-between text-sm"><span>{t("tax")}</span><span>{formatCurrency(totals.tax, locale, "CHF")}</span></div><div className="flex items-center justify-between text-xl font-semibold"><span>{t("total")}</span><span>{formatCurrency(totals.total, locale, "CHF")}</span></div></div><div className="space-y-3 rounded-[22px] bg-white/10 p-4"><div className="space-y-2"><label className="text-sm font-medium">{t("paymentMethod")}</label><Select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as typeof paymentMethod)}><option value="cash">{t("payments.cash")}</option><option value="card">{t("payments.card")}</option><option value="mobile_payment">{t("payments.mobile_payment")}</option><option value="other">{t("payments.other")}</option></Select></div><div className="space-y-2"><label className="text-sm font-medium">{t("paymentAmount")}</label><Input type="number" step="0.01" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} /></div>{paymentMethod === "cash" ? <div className="space-y-2"><label className="text-sm font-medium">{t("tenderedAmount")}</label><Input type="number" step="0.01" value={tenderedAmount} onChange={(event) => setTenderedAmount(event.target.value)} /><div className="grid grid-cols-4 gap-2">{quickCashAmounts.map((amount) => <Button key={amount} type="button" variant="secondary" onClick={() => { setPaymentAmount(String(totals.total)); setTenderedAmount(String(amount)); }}>{formatCurrency(amount, locale, "CHF")}</Button>)}</div></div> : null}<div className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 text-sm"><span>{t("changeDue")}</span><span>{formatCurrency(changeDue, locale, "CHF")}</span></div></div><div className="space-y-2 rounded-[22px] bg-white/10 p-4"><Input placeholder={t("holdNote")} value={holdNote} onChange={(event) => setHoldNote(event.target.value)} /><Button type="button" variant="secondary" className="w-full" disabled={isPending || cartLines.length === 0} onClick={holdCurrentSale}>{t("holdSale")}</Button></div><div className="grid shrink-0 grid-cols-2 gap-3"><Button variant="secondary" size="lg" onClick={clearCartWithConfirmation}>{t("clearSale")}</Button><Button size="lg" disabled={isPending || cartLines.length === 0} onClick={() => startTransition(completeSale)}><CreditCard className="size-4" />{isPending ? t("completing") : t("completeSale")}</Button></div>{receiptPreview ? <div className="rounded-[22px] bg-white p-4 text-[#0f172a]"><div className="text-sm text-[var(--muted-foreground)]">Receipt</div><div className="font-semibold">{receiptPreview.documentNumber ?? receiptPreview.receiptId}</div><div className="mt-3 flex justify-between text-sm"><span>{t("total")}</span><span>{formatCurrency(receiptPreview.totals.total, locale, "CHF")}</span></div><div className="mt-2 flex justify-between text-sm"><span>{t("changeDue")}</span><span>{formatCurrency(receiptPreview.changeDue, locale, "CHF")}</span></div></div> : null}</>}
              </CardContent></Card></aside>
        </div>

        <div className="pos-mobile-nav sticky bottom-2 z-20 mt-4 lg:hidden"><div className="grid grid-cols-3 gap-2 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-2 shadow-panel"><Button type="button" variant={mobilePanel === "products" ? "default" : "secondary"} onClick={() => { setMobilePanel("products"); scrollToRegisterSection("products"); }}>Products</Button><Button type="button" variant={mobilePanel === "cart" ? "default" : "secondary"} onClick={() => { focusOperationalTab("cart"); scrollToRegisterSection("operational"); }}>Cart</Button><Button type="button" variant={mobilePanel === "payment" ? "default" : "secondary"} onClick={() => { focusOperationalTab("payment"); scrollToRegisterSection("operational"); }}>Payment</Button></div></div>
      </main>
    </div>
  );
}





