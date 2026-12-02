import { describe, expect, it } from "vitest";

import {
  buildTemplatePosLayoutSchema,
  flattenTemplateCategories,
  groceryTemplate,
  POS_BUSINESS_TEMPLATES,
  restaurantTemplate,
} from "@/features/pos/templates/business-templates";
import { templateCategoryMatchesExisting } from "@/features/pos/templates/matching";
import type { PosDashboardLayoutSchema, PosDashboardTile } from "@/features/pos/types";

function collectTiles(layout: PosDashboardLayoutSchema): PosDashboardTile[] {
  return layout.screens.flatMap((screen) =>
    screen.regions.flatMap((region) => [
      ...(region.tiles ?? []),
      ...(region.tileGroups ?? []).flatMap((group) => group.tiles),
    ]),
  );
}

describe("POS business templates", () => {
  it("defines restaurant and grocery category templates with localized labels", () => {
    expect(POS_BUSINESS_TEMPLATES.map((template) => template.templateKey)).toEqual([
      "restaurant-cafe",
      "grocery-supermarket",
    ]);

    expect(restaurantTemplate.categories.map((category) => category.code)).toContain(
      "REST_STARTERS",
    );
    expect(groceryTemplate.categories.map((category) => category.code)).toContain(
      "GROC_VEGETABLES",
    );

    for (const category of [
      ...restaurantTemplate.categories,
      ...groceryTemplate.categories,
    ]) {
      expect(category.label.en).toBeTruthy();
      expect(category.label.de).toBeTruthy();
      expect(category.label.fr).toBeTruthy();
      expect(category.visual.backgroundColor).toMatch(/^#[0-9a-f]{6}$/i);
      expect(category.visual.textColor).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("creates category layout tiles that reference real category IDs", () => {
    const categories = flattenTemplateCategories(restaurantTemplate.categories);
    const categoryIdsByCode = new Map(
      categories.map((category, index) => [
        category.code,
        `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      ]),
    );

    const layout = buildTemplatePosLayoutSchema({
      template: restaurantTemplate,
      categoryIdsByCode,
    });
    const categoryTiles = collectTiles(layout).filter(
      (tile) => tile.tileType === "category",
    );

    expect(layout.tabs?.map((tab) => tab.label.en)).toEqual([
      "Main",
      "Food",
      "Drinks",
      "Desserts",
      "Tables",
      "Manager",
    ]);
    expect(categoryTiles).toHaveLength(18);
    expect(categoryTiles.every((tile) => categoryIdsByCode.has(
      categories.find((category) => category.label.en === tile.label.en)?.code ?? "",
    ))).toBe(true);
    expect(categoryTiles.every((tile) => Boolean(tile.categoryId))).toBe(true);
    expect(collectTiles(layout)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: expect.objectContaining({ en: "Daily Specials" }),
          actionKey: "open_smart_group",
          actionPayload: { smartGroup: "daily_specials" },
        }),
        expect.objectContaining({
          label: expect.objectContaining({ en: "Favorite Products" }),
          actionKey: "open_smart_group",
          actionPayload: { smartGroup: "favorites" },
        }),
        expect.objectContaining({
          label: expect.objectContaining({ en: "Fast Moving" }),
          actionKey: "open_smart_group",
          actionPayload: { smartGroup: "fast_moving" },
        }),
      ]),
    );
  });

  it("keeps duplicate matching idempotent by code or localized name", () => {
    const starters = restaurantTemplate.categories.find(
      (category) => category.code === "REST_STARTERS",
    );
    expect(starters).toBeDefined();

    expect(
      templateCategoryMatchesExisting(
        {
          code: "CUSTOM_STARTERS",
          name_translations: { en: "  starters  ", de: "", fr: "" },
        },
        starters!,
      ),
    ).toBe(true);
    expect(
      templateCategoryMatchesExisting(
        {
          code: "REST_STARTERS",
          name_translations: { en: "Different label", de: "", fr: "" },
        },
        starters!,
      ),
    ).toBe(true);
  });

  it("defines editable product groups and restaurant halls without fake products", () => {
    expect(restaurantTemplate.productGroups.map((group) => group.name)).toEqual([
      "Fast Moving",
      "Daily Specials",
      "Drinks",
      "Desserts",
      "Takeaway Favorites",
    ]);
    expect(groceryTemplate.productGroups.map((group) => group.name)).toEqual([
      "Fast Moving",
      "Daily Essentials",
      "Fresh Items",
      "Fridge & Frozen",
      "Household",
    ]);

    expect(restaurantTemplate.restaurantHalls?.map((hall) => hall.name)).toEqual([
      "Main Hall",
      "Family Hall",
      "Outdoor / Terrace",
      "Takeaway Counter",
    ]);
    expect(
      restaurantTemplate.restaurantHalls?.reduce(
        (total, hall) => total + hall.tables.length,
        0,
      ),
    ).toBe(29);
    expect(collectTiles(buildTemplatePosLayoutSchema({
      template: groceryTemplate,
      categoryIdsByCode: new Map(
        groceryTemplate.categories.map((category, index) => [
          category.code,
          `cat-${index}`,
        ]),
      ),
    })).some((tile) => tile.tileType === "product")).toBe(false);
  });
});
