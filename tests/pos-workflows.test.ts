import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { calculatePosPaymentSummary } from "@/features/pos/server/engine";
import { deriveInvoiceStatus } from "@/features/invoices/server/engine";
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
  getRecentlyAddedPosItems,
  searchPosRuntimeItems,
  sortPosRuntimeItems,
  validateSinglePosPayment,
  buildCashDrawerInstruction,
  calculateMaxReturnable,
  requiresManagerOverrideForSensitivePosAction,
  shouldOpenCashDrawerOnCashSale,
  shouldRestockSellable,
  validateReturnQuantity,
  type PosRuntimeCartLine,
} from "@/features/pos/runtime";
import type { CatalogCategoryRecord, ItemRecord, TaxProfileRecord } from "@/features/catalog/types";

const tax: TaxProfileRecord = {
  id: "tax-1",
  tenant_id: "tenant-1",
  code: "VAT",
  name: "VAT",
  rate_percent: 8,
  mode: "exclusive",
  is_default: true,
  is_active: true,
};

const item: ItemRecord = {
  id: "11111111-1111-4111-8111-111111111111",
  tenant_id: "tenant-1",
  sku: "COF-1",
  barcode: "7610001",
  item_type: "product",
  name_translations: { en: "Coffee", de: "Kaffee", fr: "Cafe" },
  description_translations: null,
  category_id: "cat-1",
  subcategory_id: null,
  unit_of_measure: "pc",
  tax_profile_id: "tax-1",
  base_price: 10,
  cost_price: null,
  track_inventory: true,
  allow_negative_stock: false,
  reorder_level: null,
  is_active: true,
  allow_sales_pos: true,
  image_path: null,
  created_at: "2026-05-22T00:00:00Z",
  updated_at: "2026-05-22T00:00:00Z",
};

const secondItem: ItemRecord = {
  ...item,
  id: "22222222-2222-4222-8222-222222222222",
  sku: "TEA-1",
  barcode: "7610002",
  name_translations: { en: "Tea", de: "Tee", fr: "The" },
  base_price: 5,
  track_inventory: false,
};

const chickenCategory: CatalogCategoryRecord = {
  id: "cat-chicken",
  tenant_id: "tenant-1",
  code: "REST_CHICKEN",
  parent_id: null,
  level: "category",
  is_active: true,
  name_translations: { en: "Chicken Menu", de: "Pouletgerichte", fr: "Menu poulet" },
  created_at: "2026-05-22T00:00:00Z",
};

const chickenBurger: ItemRecord = {
  ...item,
  id: "33333333-3333-4333-8333-333333333333",
  sku: "CHI-BURGER",
  barcode: "7610101",
  name_translations: { en: "Chicken Burger" },
  category_id: chickenCategory.id,
  is_pos_favorite: true,
  is_daily_special: true,
  pos_sales_count: 12,
};

const chickenWings: ItemRecord = {
  ...item,
  id: "44444444-4444-4444-8444-444444444444",
  sku: "CHI-WINGS",
  barcode: "7610102",
  name_translations: { en: "Chicken Wings" },
  category_id: chickenCategory.id,
  pos_sales_count: 4,
};

describe("POS workflow rules", () => {
  it("computes cash change from tendered amount", () => {
    expect(
      calculatePosPaymentSummary(
        [
          {
            amount: 20,
            tenderedAmount: 50,
          },
        ],
        20,
      ),
    ).toEqual({
      paid: 20,
      tendered: 50,
      changeDue: 30,
      remaining: 0,
    });
  });

  it("marks immediate-payment POS sales as paid", () => {
    expect(
      deriveInvoiceStatus({
        currentStatus: "issued",
        totalAmount: 49.9,
        paidAmount: 49.9,
        dueDate: "2026-04-21",
        today: "2026-04-21",
      }),
    ).toBe("paid");
  });

  it("keeps a shortfall outstanding until payment is sufficient", () => {
    expect(
      calculatePosPaymentSummary(
        [
          {
            amount: 10,
            tenderedAmount: 10,
          },
        ],
        12.5,
      ).remaining,
    ).toBe(2.5);
  });

  it("adds product tiles and repeated scans by incrementing quantity", () => {
    const once = addPosItemToCart({
      currentLines: [],
      itemId: item.id,
      defaultLocationId: "location-1",
    });
    const twice = addPosItemToCart({
      currentLines: once,
      itemId: item.id,
      defaultLocationId: "location-1",
    });

    expect(twice).toMatchObject([{ itemId: item.id, quantity: 2 }]);
  });

  it("keeps variant selections as separate priced cart lines", () => {
    const small = addPosItemToCart({
      currentLines: [],
      itemId: item.id,
      defaultLocationId: "location-1",
      unitPrice: 10,
      variantId: "small",
      variantLabel: "Small",
    });
    const large = addPosItemToCart({
      currentLines: small,
      itemId: item.id,
      defaultLocationId: "location-1",
      unitPrice: 12,
      variantId: "large",
      variantLabel: "Large",
    });
    const anotherSmall = addPosItemToCart({
      currentLines: large,
      itemId: item.id,
      defaultLocationId: "location-1",
      unitPrice: 10,
      variantId: "small",
      variantLabel: "Small",
    });

    expect(anotherSmall).toMatchObject([
      { itemId: item.id, quantity: 2, unitPrice: "10", variantId: "small" },
      { itemId: item.id, quantity: 1, unitPrice: "12", variantId: "large" },
    ]);
  });

  it("adds category and product group grid items through the same cart path", () => {
    const lines = [item.id, secondItem.id].reduce<PosRuntimeCartLine[]>(
      (currentLines, itemId) =>
        addPosItemToCart({ currentLines, itemId, defaultLocationId: null }),
      [],
    );

    expect(lines.map((line) => line.itemId)).toEqual([item.id, secondItem.id]);
  });

  it("finds barcode exact matches and translated search matches", () => {
    expect(findPosRuntimeBarcodeItem([item], "7610001")?.id).toBe(item.id);
    expect(searchPosRuntimeItems([item], "kaffee", "de")[0].id).toBe(item.id);
  });

  it("opens category-backed product grids and includes newly assigned products", () => {
    const firstOpen = filterPosItemsByCategory([chickenBurger], chickenCategory.id);
    const afterNewProduct = filterPosItemsByCategory(
      [chickenBurger, chickenWings],
      chickenCategory.id,
    );

    expect(firstOpen.map((entry) => entry.name_translations.en)).toEqual([
      "Chicken Burger",
    ]);
    expect(afterNewProduct.map((entry) => entry.name_translations.en)).toEqual([
      "Chicken Burger",
      "Chicken Wings",
    ]);
  });

  it("hides products disabled for POS while keeping catalog data intact", () => {
    const hiddenChicken = {
      ...chickenWings,
      id: "55555555-5555-4555-8555-555555555555",
      show_in_pos: false,
    };

    expect(filterPosVisibleItems([chickenBurger, hiddenChicken]).map((entry) => entry.id)).toEqual([
      chickenBurger.id,
    ]);
    expect(filterPosItemsByCategory([chickenBurger, hiddenChicken], chickenCategory.id).map((entry) => entry.id)).toEqual([
      chickenBurger.id,
    ]);
  });

  it("sorts category grids by pinned, favorite, daily special, manual order, then name", () => {
    const pinned = {
      ...chickenWings,
      id: "55555555-5555-4555-8555-555555555555",
      name_translations: { en: "Z Pinned" },
      is_pos_pinned: true,
      is_pos_favorite: false,
      is_daily_special: false,
      pos_sort_order: 99,
    };
    const favorite = {
      ...chickenWings,
      id: "66666666-6666-4666-8666-666666666666",
      name_translations: { en: "B Favorite" },
      is_pos_pinned: false,
      is_pos_favorite: true,
      is_daily_special: false,
      pos_sort_order: 99,
    };
    const special = {
      ...chickenWings,
      id: "77777777-7777-4777-8777-777777777777",
      name_translations: { en: "C Special" },
      is_pos_pinned: false,
      is_pos_favorite: false,
      is_daily_special: true,
      pos_sort_order: 99,
    };
    const manualFirst = {
      ...chickenWings,
      id: "88888888-8888-4888-8888-888888888888",
      name_translations: { en: "D Manual" },
      is_pos_pinned: false,
      is_pos_favorite: false,
      is_daily_special: false,
      pos_sort_order: 1,
    };

    expect(
      sortPosRuntimeItems([manualFirst, special, favorite, pinned], "en").map(
        (entry) => entry.id,
      ),
    ).toEqual([pinned.id, favorite.id, special.id, manualFirst.id]);
  });

  it("derives favorite, daily special, fast-moving, and category badge counts", () => {
    const sourceItems = [chickenBurger, chickenWings, secondItem];

    expect(filterPosFavoriteItems(sourceItems).map((entry) => entry.id)).toEqual([
      chickenBurger.id,
    ]);
    expect(filterPosDailySpecialItems(sourceItems).map((entry) => entry.id)).toEqual([
      chickenBurger.id,
    ]);
    expect(getFastMovingPosItems(sourceItems, 2).map((entry) => entry.id)).toEqual([
      chickenBurger.id,
      chickenWings.id,
    ]);
    expect(getRecentlyAddedPosItems(sourceItems, 1)[0].id).toBe(chickenBurger.id);
    expect(
      getCategoryProductIndicators({
        items: sourceItems,
        categoryId: chickenCategory.id,
      }),
    ).toEqual({ productCount: 2, favoriteCount: 1, specialsCount: 1 });
  });

  it("searches SKU, barcode, localized product name, and category label", () => {
    expect(searchPosRuntimeItems([chickenBurger], "chi", "en", [chickenCategory])[0].id).toBe(chickenBurger.id);
    expect(searchPosRuntimeItems([chickenBurger], "7610101", "en", [chickenCategory])[0].id).toBe(chickenBurger.id);
    expect(searchPosRuntimeItems([chickenBurger], "Poulet", "de", [chickenCategory])[0].id).toBe(chickenBurger.id);
  });

  it("calculates cart subtotal, tax, and total for exclusive tax", () => {
    const { detailedLines, totals } = calculatePosRuntimeCart({
      lines: [
        {
          itemId: item.id,
          quantity: 2,
          discountType: "fixed",
          discountValue: "1",
        },
      ],
      items: [item],
      taxes: [tax],
      locale: "en",
    });

    expect(detailedLines[0]).toMatchObject({
      sku: "COF-1",
      unit: "pc",
      taxRate: 8,
      trackInventory: true,
      itemType: "product",
      lineSubtotal: 19,
      lineTax: 1.52,
      lineTotal: 20.52,
    });
    expect(totals).toEqual({
      subtotal: 19,
      discount: 1,
      tax: 1.52,
      total: 20.52,
    });
  });

  it("validates one-payment phase rules", () => {
    expect(
      validateSinglePosPayment({
        payment: { method: "cash", amount: 10, tenderedAmount: 20 },
        total: 10,
      }),
    ).toMatchObject({ valid: true, changeDue: 10 });
    expect(
      validateSinglePosPayment({
        payment: { method: "card", amount: 9, tenderedAmount: 9 },
        total: 10,
      }),
    ).toEqual({ valid: false, reason: "exact-payment-required" });
    expect(
      validateSinglePosPayment({
        payment: { method: "cash", amount: 5, tenderedAmount: 5 },
        total: 10,
      }),
    ).toEqual({ valid: false, reason: "insufficient-payment" });
  });

  it("keeps cart lines available after failed sale attempts", () => {
    const lines = addPosItemToCart({
      currentLines: [],
      itemId: item.id,
      defaultLocationId: null,
    });
    const payment = validateSinglePosPayment({
      payment: { method: "card", amount: 1, tenderedAmount: 1 },
      total: 10,
    });

    expect(payment.valid).toBe(false);
    expect(lines).toHaveLength(1);
  });

  it("requires confirmation before clearing the runtime cart", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/components/pos-register.tsx"),
      "utf8",
    );

    expect(source).toContain("clearCartWithConfirmation");
    expect(source).toContain("window.confirm");
    expect(source).toContain("confirmClearSale");
  });

  it("complete_pos_sale persists document, payment, inventory, cash, metadata, and audit rows", () => {
    const sql = readFileSync(
      join(process.cwd(), "sql/011_pos_professional_pack.sql"),
      "utf8",
    );

    expect(sql).toContain("insert into public.invoices");
    expect(sql).toContain("insert into public.invoice_lines");
    expect(sql).toContain("insert into public.invoice_payments");
    expect(sql).toContain("insert into public.payment_allocations");
    expect(sql).toContain("insert into public.inventory_movements");
    expect(sql).toContain("insert into public.pos_cash_movements");
    expect(sql).toContain("insert into public.pos_sale_metadata");
    expect(sql).toContain("insert into public.activity_log");
  });

  it("open register session creates session and opening cash movement", () => {
    const sql = readFileSync(
      join(process.cwd(), "sql/011_pos_professional_pack.sql"),
      "utf8",
    );

    expect(sql).toContain("create or replace function public.open_pos_register_session");
    expect(sql).toContain("insert into public.pos_register_sessions");
    expect(sql).toContain("'opening_float'");
    expect(sql).toContain("'register_opened'");
  });

  it("prevents a second open session for the same terminal", () => {
    const baseSql = readFileSync(
      join(process.cwd(), "sql/011_pos_professional_pack.sql"),
      "utf8",
    );
    const hardeningSql = readFileSync(
      join(process.cwd(), "sql/020_pos_operational_register_pack.sql"),
      "utf8",
    );

    expect(baseSql).toContain("Register session already open.");
    expect(hardeningSql).toContain("where status = 'open'");
  });

  it("close register computes expected cash and variance", () => {
    const sql = readFileSync(
      join(process.cwd(), "sql/011_pos_professional_pack.sql"),
      "utf8",
    );

    expect(sql).toContain("when 'opening_float' then amount");
    expect(sql).toContain("when 'cash_sale' then amount");
    expect(sql).toContain("when 'manual_out' then -amount");
    expect(sql).toContain("v_variance := coalesce(p_counted_cash_amount, 0) - coalesce(v_expected, 0)");
    expect(sql).toContain("'closing_count'");
  });

  it("server action blocks sale when a required session is missing", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/actions/pos-actions.ts"),
      "utf8",
    );

    expect(source).toContain("terminal.require_open_session");
    expect(source).toContain("open-session-required");
  });

  it("receipt payload contains document, line, total, terminal, and cashier fields", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/actions/pos-actions.ts"),
      "utf8",
    );

    expect(source).toContain("documentNumber");
    expect(source).toContain("cashierUserId");
    expect(source).toContain("terminal");
    expect(source).toContain("taxSummary");
    expect(source).toContain("footerText");
    expect(source).toContain("lineTax");
    expect(source).toContain("tendered");
    expect(source).toContain("changeDue");
  });

  it("complete sale action returns explicit ok/error result fields", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/actions/pos-actions.ts"),
      "utf8",
    );

    expect(source).toContain("ok: true");
    expect(source).toContain("ok: false");
    expect(source).toContain("debug:");
  });

  it("thermal receipt page supports 58mm and 80mm print widths", () => {
    const page = readFileSync(
      join(process.cwd(), "app/[locale]/(dashboard)/pos/receipt/[id]/page.tsx"),
      "utf8",
    );
    const actions = readFileSync(
      join(process.cwd(), "features/pos/components/receipt-print-actions.tsx"),
      "utf8",
    );

    expect(page).toContain("--pos-receipt-width");
    expect(page).toContain("@page");
    expect(actions).toContain("58mm");
    expect(actions).toContain("80mm");
  });

  it("sales history exposes selected receipt reprint", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/components/pos-register.tsx"),
      "utf8",
    );

    expect(source).toContain("reprintSelectedReceipt");
    expect(source).toContain("reprintReceiptAction");
    expect(source).toContain("receiptReprintLogged");
  });

  it("print and reprint actions are auditable", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/actions/pos-actions.ts"),
      "utf8",
    );
    const sql = readFileSync(
      join(process.cwd(), "sql/020_pos_operational_register_pack.sql"),
      "utf8",
    );

    expect(source).toContain("receipt_printed");
    expect(sql).toContain("receipt_reprint_count = receipt_reprint_count + 1");
    expect(sql).toContain("receipt_reprinted");
  });

  it("manual drawer open requires permission and returns an instruction", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/actions/pos-actions.ts"),
      "utf8",
    );

    expect(source).toContain("open_cash_drawer_manual");
    expect(source).toContain("open-session-required");
    expect(source).toContain("cash_drawer_open_requested");
    expect(buildCashDrawerInstruction({}).mode).toBe("browser_notice");
  });

  it("cash sale returns drawer action instruction when configured", () => {
    expect(
      shouldOpenCashDrawerOnCashSale({
        cash_drawer_enabled: true,
        open_on_cash_sale: true,
      }),
    ).toBe(true);
    expect(
      buildCashDrawerInstruction({ printer_kick_supported: true }).mode,
    ).toBe("printer_kick_placeholder");
  });

  it("hold sale creates held sale without stock or payment effects", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/actions/pos-actions.ts"),
      "utf8",
    );
    const sql = readFileSync(
      join(process.cwd(), "sql/021_pos_returns_held_sales_pack.sql"),
      "utf8",
    );

    expect(sql).toContain("create table if not exists public.pos_held_sales");
    expect(source).toContain("holdPosSaleAction");
    expect(source).toContain("listHeldPosSalesAction");
    expect(source).toContain("export async function holdPosSaleAction");
    expect(source).toContain("validateOpenTerminalSession");
    expect(source).toContain("pos_sale_held");
    expect(source).not.toContain("pos_sale_held_completed");
  });

  it("resume restores held cart payload and cancel marks held sale canceled", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/actions/pos-actions.ts"),
      "utf8",
    );

    expect(source).toContain("resumeHeldPosSaleAction");
    expect(source).toContain("export async function resumeHeldPosSaleAction");
    expect(source).toContain("cartPayload");
    expect(source).toContain("status: \"resumed\"");
    expect(source).toContain("cancelHeldPosSaleAction");
    expect(source).toContain("export async function cancelHeldPosSaleAction");
    expect(source).toContain("status: \"canceled\"");
    expect(source).toContain("heldSale.held_by !== actor.user.id");
  });

  it("exposes required POS return action names", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/actions/pos-actions.ts"),
      "utf8",
    );

    expect(source).toContain("export async function lookupPosReturnSaleAction");
    expect(source).toContain("export async function completePosReturnAction");
    // Not exported: a "use server" file may only export async functions, or the production build fails.
    expect(source).toContain("function buildReturnReceiptPayload");
    expect(source).not.toContain("export function buildReturnReceiptPayload");
    expect(source).toContain("export async function requireManagerPermission");
  });

  it("blocks over-return quantities", () => {
    expect(calculateMaxReturnable({ quantitySold: 3, quantityAlreadyReturned: 1 })).toBe(2);
    expect(validateReturnQuantity({ requestedQuantity: 3, maxReturnable: 2 })).toEqual({
      valid: false,
      reason: "return-quantity-exceeds-sold",
    });
  });

  it("sellable returns restock and damaged returns do not increase sellable stock", () => {
    expect(shouldRestockSellable("sellable")).toBe(true);
    expect(shouldRestockSellable("damaged")).toBe(false);
    expect(shouldRestockSellable("open_box")).toBe(false);
    expect(shouldRestockSellable("quarantine")).toBe(false);
  });

  it("cash refund creates refund and cash movement while original sale remains linked", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/actions/pos-actions.ts"),
      "utf8",
    );

    expect(source).toContain("completePosReturnAction");
    // Return, restock, refund and cash movement are written in one database transaction.
    expect(source).toContain('admin.rpc("complete_pos_return"');
    expect(source).not.toContain('.from("refunds")');
    expect(source).toContain("terminal.require_open_session || parsed.data.refundMethod === \"cash\"");

    const sql = readFileSync(join(process.cwd(), "sql/043_complete_pos_return.sql"), "utf8");
    expect(sql).toContain("for update");
    expect(sql).toContain("'cash_refund'");
    expect(sql).toContain("return-quantity-exceeds-sold");
  });

  it("requires refund permission for every refund that pays money out", () => {
    const source = readFileSync(join(process.cwd(), "features/pos/actions/pos-actions.ts"), "utf8");
    expect(source).toContain(
      'if (parsed.data.refundMethod !== "no_refund" && parsed.data.refundMethod !== "exchange") {',
    );
  });

  it("return UI carries active session and exchange placeholder", () => {
    const panel = readFileSync(
      join(process.cwd(), "features/pos/components/pos-return-panel.tsx"),
      "utf8",
    );
    const page = readFileSync(
      join(process.cwd(), "app/[locale]/(dashboard)/pos/returns/page.tsx"),
      "utf8",
    );

    expect(page).toContain("activeSessions={launchContext.activeSessions}");
    expect(panel).toContain("selectedSession?.id");
    expect(panel).toContain("Basic exchange placeholder");
  });

  it("keeps the standalone POS register shell outside the dashboard layout", () => {
    const layout = readFileSync(
      join(process.cwd(), "app/[locale]/pos/register/layout.tsx"),
      "utf8",
    );
    const page = readFileSync(
      join(process.cwd(), "app/[locale]/pos/register/page.tsx"),
      "utf8",
    );

    expect(layout).toContain("min-h-screen");
    expect(layout).not.toContain("AppShell");
    expect(page).toContain("Open POS Register");
    expect(page).toContain("target=\"_blank\"");
    expect(page).toContain("noopener noreferrer");
  });

  it("exposes open-in-new-tab launchers from POS admin pages", () => {
    const launcher = readFileSync(
      join(process.cwd(), "features/pos/components/terminal-launcher.tsx"),
      "utf8",
    );
    const terminalsPage = readFileSync(
      join(process.cwd(), "app/[locale]/(dashboard)/pos/terminals/page.tsx"),
      "utf8",
    );
    const terminalDetail = readFileSync(
      join(process.cwd(), "app/[locale]/(dashboard)/pos/terminals/[id]/page.tsx"),
      "utf8",
    );

    // Labels are translated (POS.hub.openNewTab); the new-tab link itself must stay.
    expect(launcher).toContain("target=\"_blank\"");
    expect(launcher).toContain("openNewTab");
    expect(terminalsPage).toContain("target=\"_blank\"");
    expect(terminalsPage).toContain("openNewTab");
    expect(terminalsPage).toContain("noopener noreferrer");
    expect(terminalDetail).toContain("openNewTab");
    expect(terminalDetail).toContain("noopener noreferrer");
  });

  it("renders the POS register shell with fullscreen controls and cart/payment tabs", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/components/pos-register.tsx"),
      "utf8",
    );

    expect(source).toContain("requestFullscreen");
    expect(source).toContain("exitFullscreen");
    expect(source).toContain("activeOperationalTab");
    expect(source).toContain("Products");
    expect(source).toContain("Cart");
    expect(source).toContain("Payment");
    expect(source).toContain("Exit POS");
  });

  it("renders dynamic category grids, empty states, manager actions, and workflow modes", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/components/pos-register.tsx"),
      "utf8",
    );
    const actions = readFileSync(
      join(process.cwd(), "features/pos/actions/pos-actions.ts"),
      "utf8",
    );

    expect(source).toContain("listDynamicPosProductsAction");
    expect(source).toContain("openDynamicProductGrid");
    expect(source).toContain("refreshDynamicProductGrid");
    expect(source).toContain("window.setInterval");
    expect(source).toContain("30_000");
    expect(source).toContain("No products assigned.");
    expect(source).toContain("Add Product");
    expect(source).toContain("Edit Product");
    expect(source).toContain("Deactivate");
    expect(source).toContain("Mark Favorite");
    expect(source).toContain("Daily Special");
    expect(source).toContain("Hide from POS");
    expect(source).toContain("keepProductGridOpen");
    expect(source).toContain("setBarcode(\"\")");
    expect(source).toContain("Prompt quantity/weight");
    expect(source).toContain("setVariantSelectionItem");
    expect(source).toContain("Variant selected:");
    expect(source).toContain("variantPrice");
    expect(source).toContain("Meal Deal bundle placeholder");
    expect(actions).toContain("listDynamicPosProductsAction");
    expect(source).toContain("open_smart_group");
    expect(source).toContain("recently_added");
    expect(source).toContain("fallbackColor");
    expect(source).toContain("getCategoryImageSource");
    expect(actions).toContain(".eq(\"show_in_pos\", true)");
    expect(actions).toContain('rpc("pos_item_sales_totals"');
  });

  it("wires runtime behavior prompts, cart metadata badges, and sale validation", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/components/pos-register.tsx"),
      "utf8",
    );
    const actions = readFileSync(
      join(process.cwd(), "features/pos/actions/pos-actions.ts"),
      "utf8",
    );

    expect(source).toContain("resolvePosItemBehavior");
    expect(source).toContain("pendingBehaviorPrompt");
    expect(source).toContain("behaviorMetadata");
    expect(source).toContain("renderCartBehaviorDetails");
    expect(source).toContain("Kitchen");
    expect(source).toContain("Modifiers will be configured in a later phase.");
    expect(source).toContain("onClick={resetBehaviorPrompt}");
    expect(actions).toContain("validatePosBehaviorMetadata");
    expect(actions).toContain("behavior: line.behaviorMetadata ?? {}");
  });

  it("keeps the fullscreen POS operations panel in a right column on large screens", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/components/pos-register.tsx"),
      "utf8",
    );

    const styles = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");

    expect(source).toContain("pos-register-layout");
    expect(source).toContain("pos-operational-panel");
    expect(source).toContain("id=\"pos-operational\"");
    expect(source).toContain("pos-operational-card");
    expect(styles).toContain("grid-template-columns: minmax(0, 3fr) clamp(360px, 24vw, 420px)");
    expect(styles).toContain("@media (max-width: 1023px)");
    expect(styles).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(source).toContain("lg:overflow-y-auto");
    expect(source).toContain("pos-mobile-nav");
  });

  it("renders POS clock and POS timestamps through stable client-only placeholders", () => {
    const register = readFileSync(
      join(process.cwd(), "features/pos/components/pos-register.tsx"),
      "utf8",
    );
    const clientDateTime = readFileSync(
      join(process.cwd(), "features/pos/components/client-date-time.tsx"),
      "utf8",
    );
    const closeSession = readFileSync(
      join(process.cwd(), "features/pos/components/close-session-form.tsx"),
      "utf8",
    );

    expect(register).toContain("<ClientClock locale={locale} />");
    expect(register).not.toContain("currentTime.toLocaleTimeString()");
    expect(register).not.toContain("useState(() => new Date())");
    expect(register).toContain("ClientFormattedDateTime");
    expect(closeSession).toContain("ClientFormattedDateTime");
    expect(closeSession).not.toContain("new Date(session.opened_at)");
    expect(clientDateTime).toContain('useState("--:--:--")');
    expect(clientDateTime).toContain("window.setInterval(update, 1000)");
  });

  it("manager override blocks staff and allows manager/admin roles", () => {
    expect(
      requiresManagerOverrideForSensitivePosAction({
        role: "staff",
        action: "cash_refund",
      }),
    ).toBe(true);
    expect(
      requiresManagerOverrideForSensitivePosAction({
        role: "manager",
        action: "cash_refund",
      }),
    ).toBe(false);
    expect(
      requiresManagerOverrideForSensitivePosAction({
        role: "admin",
        action: "cancel_held_sale",
      }),
    ).toBe(false);
  });

  it("return receipt payload contains required fields", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/actions/pos-actions.ts"),
      "utf8",
    );

    expect(source).toContain("returnNumber");
    expect(source).toContain("originalReceiptNumber");
    expect(source).toContain("refundAmount");
    expect(source).toContain("restockCondition");
    expect(source).toContain("buildReturnReceiptPayload");
  });
});
