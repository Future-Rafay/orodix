import { describe, expect, it } from "vitest";

import type { ItemRecord } from "@/features/catalog/types";
import {
  resolvePosItemBehavior,
  validatePosBehaviorMetadata,
} from "@/features/pos/behavior-runtime";
import { addPosItemToCart } from "@/features/pos/runtime";

const baseItem: ItemRecord = {
  id: "11111111-1111-4111-8111-111111111111",
  tenant_id: "tenant-1",
  sku: "ITEM-1",
  barcode: "7610001",
  item_type: "product",
  name_translations: { en: "Item" },
  description_translations: null,
  category_id: "cat-1",
  subcategory_id: null,
  unit_of_measure: "pc",
  tax_profile_id: "tax-1",
  base_price: 10,
  cost_price: null,
  track_inventory: false,
  allow_negative_stock: false,
  reorder_level: null,
  is_active: true,
  allow_sales_pos: true,
  image_path: null,
  created_at: "2026-05-22T00:00:00Z",
  updated_at: "2026-05-22T00:00:00Z",
};

function itemWith(overrides: Partial<ItemRecord>): ItemRecord {
  return { ...baseItem, ...overrides };
}

describe("POS behavior runtime", () => {
  it("adds normal items directly", () => {
    expect(
      resolvePosItemBehavior({
        item: baseItem,
        enabledBehaviors: [],
        context: {},
      }),
    ).toEqual({
      instructions: [{ type: "add_directly" }],
      requiresPrompt: false,
    });
  });

  it("opens quantity and weighted prompts for variable items", () => {
    expect(
      resolvePosItemBehavior({
        item: itemWith({ prompt_quantity: true }),
        enabledBehaviors: [],
      }).instructions,
    ).toContainEqual({ type: "prompt_quantity", reason: "quantity_required" });

    expect(
      resolvePosItemBehavior({
        item: itemWith({ is_weighted_item: true, unit_of_measure: "kg" }),
        enabledBehaviors: ["weighted-items"],
      }).instructions,
    ).toContainEqual({ type: "prompt_weight", unitLabel: "kg" });
  });

  it("stores entered quantities, notes, and serial metadata on separate cart lines", () => {
    const firstSerial = addPosItemToCart({
      currentLines: [],
      itemId: baseItem.id,
      defaultLocationId: null,
      quantity: 1,
      behaviorMetadata: {
        note: "No onions",
        enteredQuantity: 1,
        serialNumber: "SN-1",
      },
    });
    const secondSerial = addPosItemToCart({
      currentLines: firstSerial,
      itemId: baseItem.id,
      defaultLocationId: null,
      quantity: 1,
      behaviorMetadata: { serialNumber: "SN-2" },
    });

    expect(secondSerial).toHaveLength(2);
    expect(secondSerial[0].behaviorMetadata).toMatchObject({
      note: "No onions",
      enteredQuantity: 1,
      serialNumber: "SN-1",
    });
    expect(secondSerial[1].behaviorMetadata).toMatchObject({
      serialNumber: "SN-2",
    });
  });

  it("validates serial, IMEI, batch, expiry, and age metadata before sale", () => {
    expect(
      validatePosBehaviorMetadata({
        item: itemWith({ requires_serial_number: true }),
        metadata: {},
        quantity: 1,
      }),
    ).toEqual({ valid: false, reason: "serial-required" });
    expect(
      validatePosBehaviorMetadata({
        item: itemWith({ requires_imei: true }),
        metadata: {},
        quantity: 1,
      }),
    ).toEqual({ valid: false, reason: "imei-required" });
    expect(
      validatePosBehaviorMetadata({
        item: itemWith({ requires_batch_number: true }),
        metadata: {},
        quantity: 1,
      }),
    ).toEqual({ valid: false, reason: "batch-required" });
    expect(
      validatePosBehaviorMetadata({
        item: itemWith({ requires_expiry_date: true }),
        metadata: {},
        quantity: 1,
      }),
    ).toEqual({ valid: false, reason: "expiry-required" });
    expect(
      validatePosBehaviorMetadata({
        item: itemWith({ age_restricted: true, minimum_age: 18 }),
        metadata: {},
        quantity: 1,
      }),
    ).toEqual({ valid: false, reason: "age-confirmation-required" });
  });

  it("marks kitchen lines and requires modifier placeholder confirmation", () => {
    expect(
      resolvePosItemBehavior({
        item: itemWith({
          requires_kitchen: true,
          kitchen_station: "Grill",
          preparation_time_minutes: 12,
        }),
        enabledBehaviors: ["kitchen"],
      }).instructions,
    ).toContainEqual({
      type: "mark_kitchen_required",
      station: "Grill",
      preparationMinutes: 12,
    });

    expect(
      validatePosBehaviorMetadata({
        item: itemWith({ requires_modifier_selection: true }),
        metadata: {},
        quantity: 1,
      }),
    ).toEqual({ valid: false, reason: "modifier-confirmation-required" });
    expect(
      validatePosBehaviorMetadata({
        item: itemWith({ requires_modifier_selection: true }),
        metadata: { modifierPlaceholder: true },
        quantity: 1,
      }),
    ).toEqual({ valid: true });
  });

  it("accepts complete metadata for required behavior fields", () => {
    expect(
      validatePosBehaviorMetadata({
        item: itemWith({
          prompt_quantity: true,
          prompt_note: true,
          requires_serial_number: true,
          requires_imei: true,
          requires_batch_number: true,
          requires_expiry_date: true,
          age_restricted: true,
          requires_modifier_selection: true,
        }),
        quantity: 2,
        metadata: {
          enteredQuantity: 2,
          note: "Gift wrap",
          serialNumber: "SN-1",
          imei: "IMEI-1",
          batchNumber: "B-1",
          expiryDate: "2027-01-01",
          ageConfirmed: true,
          modifierPlaceholder: true,
        },
      }),
    ).toEqual({ valid: true });
  });
});
