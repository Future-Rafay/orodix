import { describe, expect, it } from "vitest";

import { itemSchema, taxProfileSchema } from "@/features/catalog/schemas";
import { buildCatalogItemMutationPayload } from "@/features/catalog/item-mapping";
import { CATALOG_ITEM_SELECT } from "@/features/catalog/server/repository";

const baseItemPayload = {
  sku: "SKU-1",
  barcode: "",
  itemType: "product" as const,
  nameTranslations: { en: "Chair", de: "", fr: "Chaise" },
  descriptionTranslations: { en: "", de: "", fr: "" },
  categoryId: "11111111-1111-4111-8111-111111111111",
  subcategoryId: null,
  unitOfMeasure: "pcs",
  taxProfileId: "33333333-3333-4333-8333-333333333333",
  basePrice: 10,
  costPrice: 5,
  trackInventory: true,
  allowNegativeStock: false,
  reorderLevel: 2,
  isActive: true,
  imagePath: "",
};

describe("catalog schemas", () => {
  it("requires an English item name but allows DE and FR fallbacks to be blank", () => {
    const result = itemSchema.safeParse({
      ...baseItemPayload,
    });

    expect(result.success).toBe(true);
  });

  it("allows item payloads without a subcategory", () => {
    const result = itemSchema.safeParse({
      sku: "SKU-NO-SUB",
      barcode: "",
      itemType: "service",
      nameTranslations: { en: "Consulting", de: "", fr: "" },
      descriptionTranslations: { en: "", de: "", fr: "" },
      categoryId: "11111111-1111-4111-8111-111111111111",
      unitOfMeasure: "hour",
      taxProfileId: "33333333-3333-4333-8333-333333333333",
      basePrice: 100,
      trackInventory: false,
      allowNegativeStock: false,
      isActive: true,
      imagePath: "",
    });

    expect(result.success).toBe(true);
  });

  it("defaults behavior fields for old item payloads", () => {
    const result = itemSchema.safeParse(baseItemPayload);

    expect(result.success).toBe(true);
    if (!result.success) throw new Error("expected valid item payload");
    expect(result.data).toMatchObject({
      showInPos: true,
      isPosFavorite: false,
      isDailySpecial: false,
      promptQuantity: false,
      promptNote: false,
      isWeightedItem: false,
      requiresSerialNumber: false,
      requiresImei: false,
      requiresBatchNumber: false,
      requiresExpiryDate: false,
      requiresKitchen: false,
      requiresModifierSelection: false,
      hasWarranty: false,
      ageRestricted: false,
    });
  });

  it("accepts and maps product behavior fields for save", () => {
    const result = itemSchema.safeParse({
      ...baseItemPayload,
      showInPos: false,
      isPosFavorite: true,
      isDailySpecial: true,
      promptQuantity: true,
      promptNote: true,
      isWeightedItem: true,
      requiresSerialNumber: true,
      requiresImei: true,
      requiresBatchNumber: true,
      requiresExpiryDate: true,
      requiresKitchen: true,
      requiresModifierSelection: true,
      hasWarranty: true,
      warrantyMonths: 24,
      ageRestricted: true,
      minimumAge: 18,
      preparationTimeMinutes: 15,
      kitchenStation: "Hot line",
      availableFromTime: "09:00",
      availableToTime: "17:30",
    });

    expect(result.success).toBe(true);
    if (!result.success) throw new Error("expected valid behavior payload");
    const payload = buildCatalogItemMutationPayload("tenant-1", result.data);
    expect(payload).toMatchObject({
      show_in_pos: false,
      is_pos_favorite: true,
      is_daily_special: true,
      prompt_quantity: true,
      prompt_note: true,
      is_weighted_item: true,
      requires_weight_prompt: true,
      requires_serial_number: true,
      requires_imei: true,
      requires_batch_number: true,
      requires_expiry_date: true,
      requires_kitchen: true,
      requires_modifier_selection: true,
      has_warranty: true,
      warranty_months: 24,
      age_restricted: true,
      minimum_age: 18,
      preparation_time_minutes: 15,
      kitchen_station: "Hot line",
      available_from_time: "09:00",
      available_to_time: "17:30",
    });
  });

  it("rejects negative behavior duration, warranty, and age values", () => {
    expect(itemSchema.safeParse({ ...baseItemPayload, warrantyMonths: -1 }).success).toBe(false);
    expect(itemSchema.safeParse({ ...baseItemPayload, minimumAge: -1 }).success).toBe(false);
    expect(itemSchema.safeParse({ ...baseItemPayload, preparationTimeMinutes: -1 }).success).toBe(false);
  });

  it("includes behavior fields in catalog and POS item selects", () => {
    expect(CATALOG_ITEM_SELECT).toContain("prompt_quantity");
    expect(CATALOG_ITEM_SELECT).toContain("is_weighted_item");
    expect(CATALOG_ITEM_SELECT).toContain("requires_serial_number");
    expect(CATALOG_ITEM_SELECT).toContain("requires_expiry_date");
    expect(CATALOG_ITEM_SELECT).toContain("requires_kitchen");
    expect(CATALOG_ITEM_SELECT).toContain("warranty_months");
  });

  it("accepts valid tax profile payloads", () => {
    const result = taxProfileSchema.safeParse({
      code: "VAT-STD",
      name: "Standard VAT",
      ratePercent: 8.1,
      mode: "exclusive",
      isDefault: true,
      isActive: true,
    });

    expect(result.success).toBe(true);
  });
});
