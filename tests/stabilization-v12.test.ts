import { describe, expect, it } from "vitest";

import { getItemDisplayName, getItemInvoiceDescription, getItemSearchScore } from "@/features/catalog/display";
import type { ItemRecord } from "@/features/catalog/types";
import { itemSchema } from "@/features/catalog/schemas";
import { paymentTermSchema } from "@/features/customers/schemas";
import { resolvePrice } from "@/features/pricing/resolver";

const baseItem: ItemRecord = {
  id: "item-1",
  tenant_id: "tenant-1",
  sku: "SERV-001",
  barcode: "761000000001",
  item_type: "service",
  name_translations: {
    en: "Consulting",
    de: "",
    fr: "",
  },
  description_translations: {
    en: "Implementation consulting",
    de: "",
    fr: "",
  },
  category_id: "category-1",
  subcategory_id: null,
  unit_of_measure: "hour",
  tax_profile_id: "tax-1",
  base_price: 150,
  cost_price: null,
  track_inventory: false,
  allow_negative_stock: false,
  reorder_level: null,
  is_active: true,
  image_path: null,
  created_at: "2026-05-21T00:00:00.000Z",
  updated_at: "2026-05-21T00:00:00.000Z",
};

describe("v12 stabilization basics", () => {
  it("keeps EN-only items visible through locale fallback labels", () => {
    expect(getItemDisplayName(baseItem, "de")).toBe("Consulting");
    expect(getItemDisplayName({ ...baseItem, name_translations: { en: "", de: "", fr: "" } }, "fr")).toBe("SERV-001");
  });

  it("matches invoice selector search across sku, barcode, names, and descriptions", () => {
    expect(getItemSearchScore(baseItem, "fr", "SERV")).toBeLessThan(3);
    expect(getItemSearchScore(baseItem, "fr", "761000")).toBeLessThan(3);
    expect(getItemSearchScore(baseItem, "de", "consulting")).toBeLessThan(3);
    expect(getItemSearchScore(baseItem, "de", "implementation")).toBeLessThan(3);
  });

  it("uses localized item descriptions for invoice lines and falls back to name", () => {
    expect(getItemInvoiceDescription(baseItem, "de")).toBe("Implementation consulting");
    expect(getItemInvoiceDescription({ ...baseItem, description_translations: { en: "", de: "", fr: "" } }, "de")).toBe(
      "Consulting",
    );
  });

  it("accepts a service item with EN name only and no stock requirement", () => {
    const parsed = itemSchema.safeParse({
      sku: baseItem.sku,
      barcode: "",
      itemType: "service",
      nameTranslations: baseItem.name_translations,
      descriptionTranslations: baseItem.description_translations,
      categoryId: "11111111-1111-4111-8111-111111111111",
      subcategoryId: null,
      unitOfMeasure: "hour",
      taxProfileId: "33333333-3333-4333-8333-333333333333",
      basePrice: 150,
      costPrice: undefined,
      trackInventory: false,
      allowNegativeStock: false,
      reorderLevel: undefined,
      isActive: true,
      imagePath: "",
    });

    expect(parsed.success).toBe(true);
  });

  it("validates Net 30 payment terms and rejects negative due days", () => {
    expect(
      paymentTermSchema.safeParse({
        name: "Net 30",
        daysDue: 30,
        description: "Payment due within 30 days",
        isDefault: true,
        isActive: true,
      }).success,
    ).toBe(true);
    expect(
      paymentTermSchema.safeParse({
        name: "Invalid",
        daysDue: -1,
        description: "",
        isDefault: false,
        isActive: true,
      }).success,
    ).toBe(false);
  });

  it("falls back to item base price when no pricing rule exists", () => {
    expect(resolvePrice({ basePrice: baseItem.base_price }).finalPrice).toBe(150);
  });
});
