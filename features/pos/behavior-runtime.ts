import type { ItemRecord } from "@/features/catalog/types";

export type PosBehaviorMetadata = {
  note?: string;
  enteredQuantity?: number;
  enteredWeight?: number;
  serialNumber?: string;
  imei?: string;
  batchNumber?: string;
  expiryDate?: string;
  ageConfirmed?: boolean;
  kitchenRequired?: boolean;
  kitchenStation?: string | null;
  preparationTimeMinutes?: number | null;
  modifierPlaceholder?: boolean;
};

export type PosItemBehaviorInstruction =
  | { type: "add_directly" }
  | { type: "prompt_quantity"; reason: string }
  | { type: "prompt_note"; reason: string }
  | { type: "prompt_weight"; unitLabel?: string }
  | { type: "prompt_serial"; field: "serial_number" | "imei" }
  | { type: "prompt_batch_expiry" }
  | { type: "prompt_age_confirmation"; minimumAge?: number }
  | { type: "prompt_modifier_placeholder" }
  | {
      type: "mark_kitchen_required";
      station?: string;
      preparationMinutes?: number;
    };

export type PosBehaviorResolution = {
  instructions: PosItemBehaviorInstruction[];
  requiresPrompt: boolean;
};

export function resolvePosItemBehavior({
  item,
  enabledBehaviors,
}: {
  item: ItemRecord;
  enabledBehaviors: string[];
  context?: Record<string, unknown>;
}): PosBehaviorResolution {
  const enabled = new Set(enabledBehaviors);
  const instructions: PosItemBehaviorInstruction[] = [];

  if (item.age_restricted) {
    instructions.push({
      type: "prompt_age_confirmation",
      minimumAge: item.minimum_age ?? undefined,
    });
  }

  if (item.requires_serial_number) {
    instructions.push({ type: "prompt_serial", field: "serial_number" });
  }

  if (item.requires_imei) {
    instructions.push({ type: "prompt_serial", field: "imei" });
  }

  if (item.requires_batch_number || item.requires_expiry_date) {
    instructions.push({ type: "prompt_batch_expiry" });
  }

  if (
    item.is_weighted_item ||
    (enabled.has("weighted-items") && item.requires_weight_prompt)
  ) {
    instructions.push({
      type: "prompt_weight",
      unitLabel: item.unit_of_measure || undefined,
    });
  } else if (item.prompt_quantity) {
    instructions.push({
      type: "prompt_quantity",
      reason: "quantity_required",
    });
  }

  if (item.prompt_note) {
    instructions.push({ type: "prompt_note", reason: "note_required" });
  }

  if (item.requires_modifier_selection) {
    instructions.push({ type: "prompt_modifier_placeholder" });
  }

  if (item.requires_kitchen) {
    instructions.push({
      type: "mark_kitchen_required",
      station: item.kitchen_station ?? undefined,
      preparationMinutes: item.preparation_time_minutes ?? undefined,
    });
  }

  if (!instructions.length) {
    instructions.push({ type: "add_directly" });
  }

  return {
    instructions,
    requiresPrompt: instructions.some(
      (instruction) =>
        instruction.type !== "add_directly" &&
        instruction.type !== "mark_kitchen_required",
    ),
  };
}

export function validatePosBehaviorMetadata(params: {
  item: ItemRecord;
  metadata?: PosBehaviorMetadata | null;
  quantity?: number;
}) {
  const metadata = params.metadata ?? {};

  if (params.item.prompt_quantity && Number(params.quantity ?? 0) <= 0) {
    return { valid: false as const, reason: "quantity-required" };
  }

  if (
    (params.item.is_weighted_item || params.item.requires_weight_prompt) &&
    Number(params.quantity ?? 0) <= 0
  ) {
    return { valid: false as const, reason: "weight-required" };
  }

  if (params.item.prompt_note && !metadata.note?.trim()) {
    return { valid: false as const, reason: "note-required" };
  }

  if (params.item.requires_serial_number && !metadata.serialNumber?.trim()) {
    return { valid: false as const, reason: "serial-required" };
  }

  if (params.item.requires_imei && !metadata.imei?.trim()) {
    return { valid: false as const, reason: "imei-required" };
  }

  if (params.item.requires_batch_number && !metadata.batchNumber?.trim()) {
    return { valid: false as const, reason: "batch-required" };
  }

  if (params.item.requires_expiry_date && !metadata.expiryDate?.trim()) {
    return { valid: false as const, reason: "expiry-required" };
  }

  if (params.item.age_restricted && metadata.ageConfirmed !== true) {
    return { valid: false as const, reason: "age-confirmation-required" };
  }

  if (
    params.item.requires_modifier_selection &&
    metadata.modifierPlaceholder !== true
  ) {
    return { valid: false as const, reason: "modifier-confirmation-required" };
  }

  return { valid: true as const };
}
