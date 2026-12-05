import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { createSafeId } from "@/features/pos/components/pos-layout-designer";
import {
  getCategoryImageSource,
  getPosTileImageSource,
  getStableTileColor,
  getTileBackgroundColor,
  isPosTileVisible,
} from "@/features/pos/tile-visuals";
import type { ItemRecord } from "@/features/catalog/types";

const imageItem: ItemRecord = {
  id: "11111111-1111-4111-8111-111111111111",
  tenant_id: "tenant-1",
  sku: "IMG-1",
  barcode: null,
  item_type: "product",
  name_translations: { en: "Image item" },
  description_translations: null,
  category_id: "cat-1",
  subcategory_id: null,
  unit_of_measure: "pc",
  tax_profile_id: "tax-1",
  base_price: 12,
  cost_price: null,
  track_inventory: true,
  allow_negative_stock: false,
  reorder_level: null,
  is_active: true,
  allow_sales_pos: true,
  image_path: "https://cdn.example.test/item.jpg",
  created_at: "2026-05-23T00:00:00Z",
  updated_at: "2026-05-23T00:00:00Z",
};

describe("POS layout designer regressions", () => {
  it("uses the /pos/layouts route instead of the removed settings route", () => {
    const files = [
      "features/pos/actions/pos-actions.ts",
      "app/[locale]/(dashboard)/settings/pos/page.tsx",
      "app/[locale]/(dashboard)/pos/layouts/page.tsx",
    ].map((path) => readFileSync(join(process.cwd(), path), "utf8"));

    expect(files.join("\n")).not.toContain("/settings" + "/pos/layouts");
    expect(files.join("\n")).toContain("/pos/layouts");
  });

  it("creates IDs when crypto.randomUUID is unavailable", () => {
    const originalCrypto = globalThis.crypto;

    Object.defineProperty(globalThis, "crypto", {
      configurable: true,
      value: {},
    });

    try {
      expect(createSafeId("tile")).toMatch(/^tile-[a-z0-9]+-[a-z0-9]+$/);
    } finally {
      Object.defineProperty(globalThis, "crypto", {
        configurable: true,
        value: originalCrypto,
      });
    }
  });

  it("returns stable fallback colors and allows manual tile color overrides", () => {
    expect(getStableTileColor("tile-1")).toBe(getStableTileColor("tile-1"));
    expect(getTileBackgroundColor({
      id: "tile-1",
      tileType: "product",
      label: { en: "Tile" },
      size: "medium",
      itemId: imageItem.id,
      visual: { backgroundColor: "#123456" },
    })).toBe("#123456");
  });

  it("uses product image when browser-usable and hides invisible runtime tiles", () => {
    expect(
      getPosTileImageSource({
        tile: {
          id: "tile-1",
          tileType: "product",
          label: { en: "Tile" },
          size: "medium",
          itemId: imageItem.id,
        },
        item: imageItem,
      }),
    ).toBe("https://cdn.example.test/item.jpg");

    expect(
      isPosTileVisible({
        id: "hidden",
        tileType: "action",
        label: { en: "Hidden" },
        size: "medium",
        visibility: { isVisible: false },
      }),
    ).toBe(false);
  });

  it("falls back to category images when product tiles have no item image", () => {
    const category = {
      id: "cat-1",
      tenant_id: "tenant-1",
      code: "CAT",
      parent_id: null,
      level: "category",
      is_active: true,
      name_translations: { en: "Category" },
      image_path: "https://cdn.example.test/category.jpg",
      created_at: "2026-05-23T00:00:00Z",
    } as const;

    expect(getCategoryImageSource(category)).toBe(
      "https://cdn.example.test/category.jpg",
    );
    expect(
      getPosTileImageSource({
        tile: {
          id: "tile-1",
          tileType: "category",
          label: { en: "Category" },
          size: "medium",
          categoryId: category.id,
        },
        category,
      }),
    ).toBe("https://cdn.example.test/category.jpg");
  });

  it("contains designer controls for visuals, visibility, and removal", () => {
    const source = readFileSync(
      join(process.cwd(), "features/pos/components/pos-layout-designer.tsx"),
      "utf8",
    );

    // Labels are translated (POS.designer); removals confirm through AlertDialog.
    expect(source).toContain('t("tileBackground")');
    expect(source).toContain('"showImage"');
    expect(source).toContain('t("removeTile")');
    expect(source).toContain('t("removeScreen")');
    expect(source).toContain('t("screenInUse")');
    expect(source).not.toContain("window.confirm");
    expect(source).toContain("isPosTileVisible(tile) ? \"\" : \"opacity-45");
  });
});
