import type { ParsedItemFormValues } from "@/features/catalog/schemas";

function normalizeOptionalNumber(value: number | undefined) {
  return typeof value === "number" && !Number.isNaN(value) ? value : null;
}

function normalizeOptionalText(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function buildCatalogItemMutationPayload(
  tenantId: string,
  values: ParsedItemFormValues,
) {
  return {
    tenant_id: tenantId,
    sku: values.sku,
    barcode: values.barcode || null,
    item_type: values.itemType,
    name_translations: values.nameTranslations,
    description_translations: values.descriptionTranslations,
    category_id: values.categoryId,
    subcategory_id: values.subcategoryId || null,
    unit_of_measure: values.unitOfMeasure,
    tax_profile_id: values.taxProfileId,
    base_price: values.basePrice,
    cost_price: normalizeOptionalNumber(values.costPrice),
    track_inventory: values.trackInventory,
    allow_negative_stock: values.allowNegativeStock,
    reorder_level: normalizeOptionalNumber(values.reorderLevel),
    is_active: values.isActive,
    show_in_pos: values.showInPos ?? true,
    is_pos_favorite: values.isPosFavorite ?? false,
    is_daily_special: values.isDailySpecial ?? false,
    prompt_quantity: values.promptQuantity ?? false,
    prompt_note: values.promptNote ?? false,
    is_weighted_item: values.isWeightedItem ?? false,
    requires_weight_prompt: values.isWeightedItem ?? false,
    requires_serial_number: values.requiresSerialNumber ?? false,
    requires_imei: values.requiresImei ?? false,
    requires_batch_number: values.requiresBatchNumber ?? false,
    requires_expiry_date: values.requiresExpiryDate ?? false,
    requires_kitchen: values.requiresKitchen ?? false,
    requires_modifier_selection: values.requiresModifierSelection ?? false,
    has_warranty: values.hasWarranty ?? false,
    warranty_months: normalizeOptionalNumber(values.warrantyMonths),
    age_restricted: values.ageRestricted ?? false,
    minimum_age: normalizeOptionalNumber(values.minimumAge),
    preparation_time_minutes: normalizeOptionalNumber(
      values.preparationTimeMinutes,
    ),
    kitchen_station: normalizeOptionalText(values.kitchenStation),
    available_from_time: normalizeOptionalText(values.availableFromTime),
    available_to_time: normalizeOptionalText(values.availableToTime),
    image_path: values.imagePath || null,
  };
}
