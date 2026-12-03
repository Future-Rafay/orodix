import { describe, expect, it } from "vitest";

import {
  buildStarterPosLayoutRecord,
  createStarterPosLayoutSchema,
} from "@/features/pos/starter-layout";
import {
  buildSystemDefaultPosLayout,
  buildPosResolvedLines,
  calculatePosTotals,
  getPosRegionTiles,
  getPosScreenTabs,
  getPosTileLabel,
  getRestrictedPosActionPermission,
  hasPosPermission,
  mergeScannedItem,
  resolvePosLayoutByPriority,
  switchPosScreenPreservingCart,
  validatePosLayoutReferences,
  validatePosLayoutSchema,
} from "@/features/pos/server/engine";
import type { ItemRecord, TaxProfileRecord } from "@/features/catalog/types";
import type { PosDashboardLayoutRecord } from "@/features/pos/types";

const posItem: ItemRecord = {
  id: "item-1",
  tenant_id: "tenant-1",
  sku: "SKU-1",
  barcode: null,
  item_type: "product",
  name_translations: { en: "Lamp" },
  description_translations: null,
  category_id: "cat-1",
  subcategory_id: null,
  unit_of_measure: "pc",
  tax_profile_id: "tax-1",
  base_price: 10.8,
  cost_price: null,
  track_inventory: false,
  allow_negative_stock: false,
  reorder_level: null,
  is_active: true,
  allow_sales_pos: true,
  image_path: null,
  created_at: "2026-05-21T00:00:00Z",
  updated_at: "2026-05-21T00:00:00Z",
};

const inclusiveTax: TaxProfileRecord = {
  id: "tax-1",
  tenant_id: "tenant-1",
  code: "VAT-INCL",
  name: "VAT inclusive",
  rate_percent: 8,
  mode: "inclusive",
  is_default: true,
  is_active: true,
};

describe("POS scanner merge behavior", () => {
  it("increments quantity in merge mode for repeated scans", () => {
    expect(
      mergeScannedItem({
        existingLines: [{ itemId: "item-1", quantity: 1 }],
        itemId: "item-1",
        mergeMode: true,
      }),
    ).toEqual([{ itemId: "item-1", quantity: 2 }]);
  });

  it("adds a new line when merge mode is disabled", () => {
    expect(
      mergeScannedItem({
        existingLines: [{ itemId: "item-1", quantity: 1 }],
        itemId: "item-1",
        mergeMode: false,
      }),
    ).toEqual([
      { itemId: "item-1", quantity: 1 },
      { itemId: "item-1", quantity: 1 },
    ]);
  });
});

describe("POS layout validation", () => {
  it("accepts valid screen references and grouped product/category/collection/action tiles", () => {
    expect(
      validatePosLayoutReferences(
        {
          version: 1,
          settings: {
            defaultScreenId: "main",
            showSearchAlways: true,
            showBarcodeInputAlways: true,
          },
          tabs: [
            {
              id: "main-tab",
              label: { en: "Main" },
              targetScreenId: "main",
              sortOrder: 1,
            },
          ],
          screens: [
            {
              id: "main",
              label: { en: "Main" },
              regions: [
                {
                  id: "grid",
                  type: "tile_grid",
                  tileGroups: [
                    {
                      id: "quick",
                      label: { en: "Quick" },
                      tiles: [
                        {
                          id: "product-lamp",
                          tileType: "product",
                          label: { en: "Lamp" },
                          size: "medium",
                          itemId: "11111111-1111-4111-8111-111111111111",
                        },
                        {
                          id: "cat-lighting",
                          tileType: "category",
                          label: { en: "Lighting" },
                          size: "medium",
                          categoryId: "22222222-2222-4222-8222-222222222222",
                        },
                        {
                          id: "collection-fast",
                          tileType: "collection",
                          label: { en: "Fast movers" },
                          size: "medium",
                          productGroupId:
                            "33333333-3333-4333-8333-333333333333",
                        },
                        {
                          id: "nav-drinks",
                          tileType: "navigation",
                          label: { en: "Drinks" },
                          size: "medium",
                          targetScreenId: "drinks",
                        },
                        {
                          id: "pay",
                          tileType: "payment",
                          label: { en: "Pay" },
                          size: "medium",
                          actionKey: "pay",
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              id: "drinks",
              label: { en: "Drinks" },
              regions: [{ id: "grid", type: "tile-grid", tiles: [] }],
            },
          ],
        },
        {
          itemIds: new Set(["11111111-1111-4111-8111-111111111111"]),
          categoryIds: new Set(["22222222-2222-4222-8222-222222222222"]),
          productGroupIds: new Set(["33333333-3333-4333-8333-333333333333"]),
        },
      ),
    ).toEqual({ valid: true });
  });

  it("rejects missing target screens", () => {
    expect(
      validatePosLayoutSchema({
        version: 1,
        screens: [
          {
            id: "main",
            label: { en: "Main" },
            regions: [
              {
                id: "grid",
                type: "tile-grid",
                tiles: [
                  {
                    id: "nav-drinks",
                    tileType: "navigation",
                    label: { en: "Drinks" },
                    size: "medium",
                    targetScreenId: "drinks",
                  },
                ],
              },
            ],
          },
        ],
      }),
    ).toEqual({ valid: false, reason: "target-screen-missing" });
  });

  it("rejects invalid tenant references before publishing", () => {
    expect(
      validatePosLayoutReferences(
        {
          version: 1,
          screens: [
            {
              id: "main",
              label: { en: "Main" },
              regions: [
                {
                  id: "grid",
                  type: "tile_grid",
                  tileGroups: [
                    {
                      id: "quick",
                      label: { en: "Quick" },
                      tiles: [
                        {
                          id: "bad-product",
                          tileType: "product",
                          label: { en: "Missing" },
                          size: "medium",
                          itemId: "11111111-1111-4111-8111-111111111111",
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
        { itemIds: new Set() },
      ),
    ).toEqual({ valid: false, reason: "product-reference-invalid" });
  });

  it("falls back localized tile labels to English", () => {
    expect(
      getPosTileLabel({ label: { en: "Favorites", de: "", fr: "" } }, "fr"),
    ).toBe("Favorites");
  });

  it("flattens legacy region tiles and grouped tiles for runtime rendering", () => {
    expect(
      getPosRegionTiles({
        id: "grid",
        type: "tile_grid",
        tiles: [
          {
            id: "legacy",
            tileType: "info",
            label: { en: "Legacy" },
            size: "medium",
          },
        ],
        tileGroups: [
          {
            id: "group",
            label: { en: "Group" },
            tiles: [
              {
                id: "grouped",
                tileType: "info",
                label: { en: "Grouped" },
                size: "medium",
              },
            ],
          },
        ],
      }).map((tile) => tile.id),
    ).toEqual(["legacy", "grouped"]);
  });

  it("builds tabs from explicit tabs or legacy screens", () => {
    expect(
      getPosScreenTabs({
        version: 1,
        tabs: [
          {
            id: "tab-2",
            label: { en: "Second" },
            targetScreenId: "two",
            sortOrder: 2,
          },
        ],
        screens: [
          {
            id: "two",
            label: { en: "Two" },
            regions: [{ id: "grid", type: "tile-grid", tiles: [] }],
          },
        ],
      })[0].id,
    ).toBe("tab-2");
    expect(
      getPosScreenTabs({
        version: 1,
        screens: [
          {
            id: "main",
            label: { en: "Main" },
            regions: [{ id: "grid", type: "tile-grid", tiles: [] }],
          },
        ],
      })[0].targetScreenId,
    ).toBe("main");
  });

  it("resolves published terminal layouts before branch and tenant defaults", () => {
    const baseLayout = {
      tenant_id: "tenant-1",
      name: "Layout",
      is_default: false,
      layout_schema: {
        version: 1,
        screens: [
          {
            id: "main",
            label: { en: "Main" },
            regions: [{ id: "grid", type: "tile-grid", tiles: [] }],
          },
        ],
      },
      is_active: true,
      created_by: null,
      created_at: "2026-05-21T00:00:00Z",
      updated_at: "2026-05-21T00:00:00Z",
    } satisfies Omit<
      PosDashboardLayoutRecord,
      "id" | "branch_id" | "terminal_id"
    >;
    const layouts: PosDashboardLayoutRecord[] = [
      {
        ...baseLayout,
        id: "tenant",
        branch_id: null,
        terminal_id: null,
        is_default: true,
        status: "published",
        scope_type: "tenant",
      },
      {
        ...baseLayout,
        id: "branch",
        branch_id: "branch-1",
        terminal_id: null,
        status: "published",
        scope_type: "branch",
      },
      {
        ...baseLayout,
        id: "terminal",
        branch_id: "branch-1",
        terminal_id: "terminal-1",
        status: "published",
        scope_type: "terminal",
      },
      {
        ...baseLayout,
        id: "draft-terminal",
        branch_id: "branch-1",
        terminal_id: "terminal-1",
        status: "draft",
        scope_type: "terminal",
      },
    ];

    expect(
      resolvePosLayoutByPriority(layouts, {
        branchId: "branch-1",
        terminalId: "terminal-1",
        requirePublished: true,
      })?.id,
    ).toBe("terminal");
    expect(
      resolvePosLayoutByPriority(layouts, {
        branchId: "branch-1",
        terminalId: "other",
        requirePublished: true,
      })?.id,
    ).toBe("branch");
    expect(
      resolvePosLayoutByPriority(
        [
          {
            ...baseLayout,
            id: "non-default-tenant",
            branch_id: null,
            terminal_id: null,
            is_default: false,
            status: "published",
            scope_type: "tenant",
          },
        ],
        {
          branchId: "missing-branch",
          terminalId: "missing-terminal",
          requirePublished: true,
        },
      ),
    ).toBeNull();
  });

  it("provides a system default layout fallback with search and payment actions", () => {
    const layout = buildSystemDefaultPosLayout("tenant-1");

    expect(layout.status).toBe("published");
    expect(layout.layout_schema.settings?.showSearchAlways).toBe(true);
    expect(layout.layout_schema.tabs?.map((tab) => tab.targetScreenId)).toEqual(
      ["main", "categories", "payments", "manager"],
    );
  });

  it("builds a starter layout with useful tabs and screens", () => {
    const layout = createStarterPosLayoutSchema();

    expect(layout.tabs?.map((tab) => tab.label.en)).toEqual([
      "Main",
      "Categories",
      "Payments",
      "Manager",
    ]);
    expect(layout.screens.map((screen) => screen.id)).toEqual([
      "main",
      "categories",
      "payments",
      "manager",
    ]);
    expect(layout.settings?.showSearchAlways).toBe(true);
    expect(layout.settings?.showBarcodeInputAlways).toBe(true);
    expect(
      layout.screens
        .flatMap((screen) => screen.regions)
        .flatMap((region) => region.tileGroups ?? [])
        .flatMap((group) => group.tiles)
        .filter((tile) => tile.actionKey === "open_smart_group")
        .map((tile) => tile.smartGroup),
    ).toEqual([
      "favorites",
      "daily_specials",
      "fast_moving",
      "recently_added",
    ]);
  });

  it("validates the starter layout without products, categories, or collections", () => {
    const layout = createStarterPosLayoutSchema();

    expect(
      validatePosLayoutReferences(layout, {
        itemIds: new Set(),
        categoryIds: new Set(),
        productGroupIds: new Set(),
      }),
    ).toEqual({ valid: true });
  });

  it("keeps old layouts compatible while skipping hidden tile references", () => {
    const layout = createStarterPosLayoutSchema();
    layout.screens[0].regions[0].tileGroups?.[0].tiles.push({
      id: "hidden-product",
      tileType: "product",
      label: { en: "Hidden product" },
      size: "medium",
      itemId: "11111111-1111-4111-8111-111111111111",
      visibility: { isVisible: false },
    });

    expect(
      validatePosLayoutReferences(layout, {
        itemIds: new Set(),
        categoryIds: new Set(),
        productGroupIds: new Set(),
      }),
    ).toEqual({ valid: true });
  });

  it("can render starter layout tiles without product data", () => {
    const layout = buildStarterPosLayoutRecord("tenant-1");
    const tiles = layout.layout_schema.screens.flatMap((screen) =>
      screen.regions.flatMap((region) => getPosRegionTiles(region)),
    );

    expect(tiles.some((tile) => tile.tileType === "product")).toBe(false);
    expect(tiles.map((tile) => tile.actionKey).filter(Boolean)).toEqual(
      expect.arrayContaining([
        "search",
        "pay",
        "clear_cart",
        "hold_sale",
        "open_drawer",
        "reprint_receipt",
        "close_session",
      ]),
    );
  });
});

describe("POS permissions", () => {
  it("allows staff to sell but not manage layouts", () => {
    expect(hasPosPermission("staff", "sell_at_terminal")).toBe(true);
    expect(hasPosPermission("staff", "manage_pos_layout")).toBe(false);
  });

  it("supports blueprint role aliases for store manager and cashier", () => {
    expect(hasPosPermission("store_manager", "manage_pos_layout")).toBe(true);
    expect(hasPosPermission("cashier", "sell_at_terminal")).toBe(true);
    expect(hasPosPermission("cashier", "manage_pos_layout")).toBe(false);
  });

  it("maps restricted action tiles to POS permissions", () => {
    expect(
      getRestrictedPosActionPermission({
        id: "drawer",
        tileType: "action",
        label: { en: "Drawer" },
        size: "medium",
        actionKey: "open_drawer",
      }),
    ).toBe("open_cash_drawer_manual");
  });
});

describe("POS runtime navigation behavior", () => {
  it("preserves cart lines while switching screens", () => {
    const cartLines = [{ itemId: "item-1", quantity: 2 }];

    expect(
      switchPosScreenPreservingCart({
        cartLines,
        screenStack: ["main"],
        currentScreenId: "drinks",
        targetScreenId: "cold-drinks",
      }),
    ).toEqual({
      screenId: "cold-drinks",
      screenStack: ["main", "drinks"],
      cartLines,
    });
  });
});

describe("POS sale line resolution", () => {
  it("rejects inactive or non-POS items at the server layer", () => {
    expect(() =>
      buildPosResolvedLines({
        lines: [{ itemId: "item-1", quantity: 1 }],
        items: [{ ...posItem, allow_sales_pos: false }],
        taxes: [inclusiveTax],
        customer: null,
        customerItemPrices: [],
        customerGroupItemPrices: [],
        discountRules: [],
        locale: "en",
      }),
    ).toThrow("item-not-sellable");
  });

  it("respects inclusive tax profiles in POS totals", () => {
    const lines = buildPosResolvedLines({
      lines: [{ itemId: "item-1", quantity: 1 }],
      items: [posItem],
      taxes: [inclusiveTax],
      customer: null,
      customerItemPrices: [],
      customerGroupItemPrices: [],
      discountRules: [],
      locale: "en",
    });
    const totals = calculatePosTotals(lines);

    expect(totals.summary).toMatchObject({
      subtotal: 10,
      tax: 0.8,
      total: 10.8,
    });
  });

  it("ignores customer prices without a fixed price instead of selling for 0", () => {
    const lines = buildPosResolvedLines({
      lines: [{ itemId: "item-1", quantity: 1 }],
      items: [posItem],
      taxes: [inclusiveTax],
      customer: null,
      customerItemPrices: [{ item_id: "item-1", fixed_price: null }],
      customerGroupItemPrices: [{ item_id: "item-1", fixed_price: null }],
      discountRules: [],
      locale: "en",
    });

    expect(calculatePosTotals(lines).summary.total).toBe(10.8);
  });

  it("applies a customer's per-item discount percent, like invoices", () => {
    const lines = buildPosResolvedLines({
      lines: [{ itemId: "item-1", quantity: 1 }],
      items: [posItem],
      taxes: [inclusiveTax],
      customer: null,
      customerItemPrices: [{ item_id: "item-1", fixed_price: null, discount_percent: 10 }],
      customerGroupItemPrices: [],
      discountRules: [],
      locale: "en",
    });

    expect(lines[0].unitPrice).toBe(9.72);
  });
});
