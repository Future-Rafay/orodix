import { z } from "zod";

export const inventoryLocationSchema = z.object({
  branchId: z.string().uuid(),
  code: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  isActive: z.boolean(),
  isDefault: z.boolean(),
});

export const stockAdjustmentSchema = z.object({
  branchId: z.string().uuid(),
  locationId: z.string().uuid().nullable(),
  itemId: z.string().uuid(),
  quantityDelta: z.number().refine((value) => value !== 0, "quantity-required"),
  reason: z.string().trim().min(1).max(120),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export type InventoryLocationFormValues = z.infer<typeof inventoryLocationSchema>;
export type StockAdjustmentFormValues = z.infer<typeof stockAdjustmentSchema>;
