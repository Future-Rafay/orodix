import { z } from "zod";

const translatedNameSchema = z.object({
  en: z.string().trim().min(1),
  de: z.string().trim().optional(),
  fr: z.string().trim().optional(),
});

const translatedDescriptionSchema = z.object({
  en: z.string().trim().optional(),
  de: z.string().trim().optional(),
  fr: z.string().trim().optional(),
});

export const categorySchema = z.object({
  code: z.string().trim().min(1).max(48),
  parentId: z.string().uuid().nullable(),
  level: z.enum(["category", "subcategory"]),
  isActive: z.boolean(),
  nameTranslations: translatedNameSchema,
});

export const itemSchema = z.object({
  sku: z.string().trim().min(1).max(64),
  barcode: z.string().trim().max(64).optional().or(z.literal("")),
  itemType: z.enum(["product", "service", "bundle"]),
  nameTranslations: translatedNameSchema,
  descriptionTranslations: translatedDescriptionSchema,
  categoryId: z.string().uuid(),
  subcategoryId: z.string().uuid().nullable().optional(),
  unitOfMeasure: z.string().trim().min(1).max(24),
  taxProfileId: z.string().uuid(),
  basePrice: z.coerce.number().min(0),
  costPrice: z.union([z.coerce.number().min(0), z.nan()]).optional(),
  trackInventory: z.boolean(),
  allowNegativeStock: z.boolean(),
  reorderLevel: z.union([z.coerce.number().min(0), z.nan()]).optional(),
  isActive: z.boolean(),
  showInPos: z.boolean().default(true),
  isPosFavorite: z.boolean().default(false),
  isDailySpecial: z.boolean().default(false),
  promptQuantity: z.boolean().default(false),
  promptNote: z.boolean().default(false),
  isWeightedItem: z.boolean().default(false),
  requiresSerialNumber: z.boolean().default(false),
  requiresImei: z.boolean().default(false),
  requiresBatchNumber: z.boolean().default(false),
  requiresExpiryDate: z.boolean().default(false),
  requiresKitchen: z.boolean().default(false),
  requiresModifierSelection: z.boolean().default(false),
  hasWarranty: z.boolean().default(false),
  warrantyMonths: z.union([z.coerce.number().int().min(0), z.nan()]).optional(),
  ageRestricted: z.boolean().default(false),
  minimumAge: z.union([z.coerce.number().int().min(0), z.nan()]).optional(),
  preparationTimeMinutes: z.union([z.coerce.number().int().min(0), z.nan()]).optional(),
  kitchenStation: z.string().trim().max(120).optional(),
  availableFromTime: z.string().trim().optional(),
  availableToTime: z.string().trim().optional(),
  imagePath: z.string().trim().optional(),
});

export const taxProfileSchema = z.object({
  code: z.string().trim().min(1).max(48),
  name: z.string().trim().min(1).max(120),
  ratePercent: z.coerce.number().min(0).max(100),
  mode: z.enum(["exclusive", "inclusive"]),
  isDefault: z.boolean(),
  isActive: z.boolean(),
});

export type CategoryFormValues = z.input<typeof categorySchema>;
export type ItemFormValues = z.input<typeof itemSchema>;
export type ParsedItemFormValues = z.output<typeof itemSchema>;
export type TaxProfileFormValues = z.input<typeof taxProfileSchema>;
