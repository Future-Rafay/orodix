import { describe, expect, it } from "vitest";

import {
  BUSINESS_TEMPLATES,
  getBusinessTemplate,
} from "@/features/business-templates/business-template-registry";
import { buildTemplatePosLayoutSchema } from "@/features/pos/templates/business-templates";

describe("Business Template Framework", () => {
  it("registers first-class industry templates", () => {
    const keys = BUSINESS_TEMPLATES.map((template) => template.key);

    expect(keys).toEqual(
      expect.arrayContaining([
        "restaurant-cafe",
        "grocery-supermarket",
        "fashion",
        "bakery",
        "pharmacy",
        "pet-shop",
        "electronics",
        "beauty",
        "hardware",
        "general-retail",
        "service-business",
        "warehouse",
      ]),
    );
    expect(new Set(keys).size).toBe(keys.length);
    expect(BUSINESS_TEMPLATES.length).toBeGreaterThanOrEqual(20);
  });

  it("exposes future-ready metadata and feature flags", () => {
    const restaurant = getBusinessTemplate("restaurant-cafe");
    const grocery = getBusinessTemplate("grocery-supermarket");
    const pharmacy = getBusinessTemplate("pharmacy");
    const electronics = getBusinessTemplate("electronics");

    expect(restaurant?.metadata).toMatchObject({
      supportsRestaurantTables: true,
      supportsKitchen: true,
      supportsReservations: true,
    });
    expect(grocery?.metadata).toMatchObject({
      supportsBarcode: true,
      supportsScale: true,
      supportsStockTracking: true,
    });
    expect(pharmacy?.metadata).toMatchObject({
      supportsLotTracking: true,
      supportsExpiryTracking: true,
    });
    expect(electronics?.workflow.posBehavior.promptSerial).toBe(true);
  });

  it("assigns workflows, reports, permissions, and themes", () => {
    const fashion = getBusinessTemplate("fashion");

    expect(fashion?.workflow).toMatchObject({
      mode: "variant",
      steps: ["Select", "Variant", "Pay", "Return"],
      posBehavior: { promptVariant: true },
    });
    expect(fashion?.reports.map((report) => report.key)).toEqual([
      "size_sales",
      "color_sales",
      "returns",
    ]);
    expect(fashion?.permissions.managerActions).toContain("returns");
    expect(fashion?.theme.primaryColor).toBe("#111827");
    expect(fashion?.theme.tilePalette.length).toBeGreaterThan(0);
  });

  it("generates categories, groups, and POS layouts from registry templates", () => {
    const grocery = getBusinessTemplate("grocery-supermarket");
    const fashion = getBusinessTemplate("fashion");
    expect(grocery).toBeDefined();
    expect(fashion).toBeDefined();

    const groceryIds = new Map(
      grocery!.categories.map((category, index) => [
        category.code,
        `grocery-${index}`,
      ]),
    );
    const groceryLayout = buildTemplatePosLayoutSchema({
      template: grocery!,
      categoryIdsByCode: groceryIds,
    });

    expect(grocery!.groups.map((group) => group.name)).toContain("Fast Moving");
    expect(groceryLayout.tabs?.map((tab) => tab.label.en)).toContain("Fresh");

    const fashionIds = new Map(
      fashion!.categories.map((category, index) => [
        category.code,
        `fashion-${index}`,
      ]),
    );
    const fashionLayout = buildTemplatePosLayoutSchema({
      template: fashion!,
      categoryIdsByCode: fashionIds,
    });
    expect(fashion!.categories.map((category) => category.code)).toContain(
      "FASH_WOMEN",
    );
    expect(fashionLayout.screens[0].regions[0].tileGroups?.[0].tiles.length).toBeGreaterThan(0);
  });
});
