import { z } from "zod";

import type { Locale } from "@/lib/i18n";
import type { PosDashboardLayoutSchema } from "@/features/pos/types";

const localeEnum = z.enum(["en", "de", "fr"]);

export const posCartLineSchema = z.object({
  itemId: z.string().uuid(),
  quantity: z.number().positive(),
  manualUnitPrice: z.boolean().optional().default(false),
  unitPrice: z.number().min(0).optional(),
  manualDiscount: z.boolean().optional().default(false),
  discountType: z.enum(["percent", "fixed"]).optional().default("fixed"),
  discountValue: z.number().min(0).optional().default(0),
  sourceInventoryLocationId: z.string().uuid().nullable().optional(),
  note: z.string().max(250).optional(),
  behaviorMetadata: z
    .object({
      note: z.string().max(500).optional(),
      enteredQuantity: z.number().positive().optional(),
      enteredWeight: z.number().positive().optional(),
      serialNumber: z.string().max(120).optional(),
      imei: z.string().max(120).optional(),
      batchNumber: z.string().max(120).optional(),
      expiryDate: z.string().max(40).optional(),
      ageConfirmed: z.boolean().optional(),
      kitchenRequired: z.boolean().optional(),
      kitchenStation: z.string().max(120).nullable().optional(),
      preparationTimeMinutes: z.number().min(0).nullable().optional(),
      modifierPlaceholder: z.boolean().optional(),
    })
    .optional(),
});

export const posPaymentSchema = z.object({
  method: z.enum(["cash", "card", "bank_transfer", "mobile_payment", "other"]),
  amount: z.number().positive(),
  tenderedAmount: z.number().positive().nullable().optional(),
  reference: z.string().max(120).nullable().optional(),
});

export const openRegisterSessionSchema = z.object({
  terminalId: z.string().uuid(),
  openingCashAmount: z.number().min(0).default(0),
  note: z.string().max(500).optional().default(""),
});

export const closeRegisterSessionSchema = z.object({
  sessionId: z.string().uuid(),
  countedCashAmount: z.number().min(0),
  note: z.string().max(500).optional().default(""),
});

export const completePosSaleSchema = z.object({
  terminalId: z.string().uuid(),
  registerSessionId: z.string().uuid().nullable(),
  customerId: z.string().uuid().nullable().optional(),
  locale: localeEnum,
  note: z.string().max(500).optional().default(""),
  restaurantContext: z
    .object({
      serviceMode: z.enum(["dine_in", "takeaway"]).default("dine_in"),
      tableId: z.string().uuid().nullable().optional(),
      restaurantOrderId: z.string().uuid().nullable().optional(),
      orderNote: z.string().max(500).optional().default(""),
    })
    .optional(),
  lines: z.array(posCartLineSchema).min(1),
  payments: z.array(posPaymentSchema).min(1),
});

export const reprintReceiptSchema = z.object({
  salesDocumentId: z.string().uuid(),
});

export const logReceiptPrintSchema = z.object({
  salesDocumentId: z.string().uuid(),
});

export const holdPosSaleSchema = z.object({
  terminalId: z.string().uuid(),
  registerSessionId: z.string().uuid().nullable().optional(),
  customerId: z.string().uuid().nullable().optional(),
  note: z.string().max(500).optional().default(""),
  cartPayload: z.object({
    lines: z.array(posCartLineSchema).min(1),
    totals: z.record(z.string(), z.unknown()).optional(),
  }),
});

export const saveRestaurantOrderSchema = z.object({
  terminalId: z.string().uuid(),
  registerSessionId: z.string().uuid().nullable().optional(),
  customerId: z.string().uuid().nullable().optional(),
  restaurantOrderId: z.string().uuid().nullable().optional(),
  serviceMode: z.enum(["dine_in", "takeaway"]).default("dine_in"),
  tableId: z.string().uuid().nullable().optional(),
  orderNote: z.string().max(500).optional().default(""),
  cartPayload: z.object({
    lines: z.array(posCartLineSchema).min(1),
    totals: z.record(z.string(), z.unknown()).optional(),
  }),
});

export const heldSaleIdSchema = z.object({
  heldSaleId: z.string().uuid(),
  reason: z.string().max(500).optional().default(""),
});

export const listHeldPosSalesSchema = z.object({
  terminalId: z.string().uuid().optional(),
  registerSessionId: z.string().uuid().nullable().optional(),
});

export const lookupPosReturnSchema = z.object({
  query: z.string().min(1).max(120),
});

export const completePosReturnSchema = z.object({
  sourceSalesDocumentId: z.string().uuid(),
  terminalId: z.string().uuid(),
  registerSessionId: z.string().uuid().nullable().optional(),
  refundMethod: z.enum([
    "cash",
    "card_manual",
    "store_credit",
    "exchange",
    "no_refund",
  ]),
  reason: z.string().max(500).optional().default(""),
  lines: z
    .array(
      z.object({
        sourceSalesDocumentLineId: z.string().uuid(),
        itemId: z.string().uuid(),
        quantity: z.number().positive(),
        unitPrice: z.number().min(0),
        restockCondition: z.enum([
          "sellable",
          "damaged",
          "open_box",
          "quarantine",
        ]),
      }),
    )
    .min(1),
});

export const openCashDrawerSchema = z.object({
  terminalId: z.string().uuid(),
  registerSessionId: z.string().uuid().nullable().optional(),
  reason: z.string().max(200).optional().default("Manual drawer open"),
  sourceDocumentId: z.string().uuid().nullable().optional(),
});

const localizedLabelSchema = z.object({
  en: z.string().min(1),
  de: z.string().optional(),
  fr: z.string().optional(),
});

const posPermissionSchema = z.enum([
  "open_register_session",
  "close_register_session",
  "sell_at_terminal",
  "apply_manual_discount_pos",
  "override_price_pos",
  "refund_pos_sale",
  "void_pos_sale_before_completion",
  "open_cash_drawer_manual",
  "manage_pos_layout",
  "manage_terminals",
  "reprint_receipt",
  "view_shift_report",
]);

const tileVisualSchema = z.object({
  backgroundColor: z.string().optional(),
  textColor: z.string().optional(),
  imageUrl: z.string().optional(),
  imageMode: z.enum(["cover", "contain", "icon", "none"]).optional(),
  icon: z.string().optional(),
  showImage: z.boolean().optional(),
  showLabel: z.boolean().optional(),
  showPrice: z.boolean().optional(),
  showStock: z.boolean().optional(),
});

const tileVisibilitySchema = z.object({
  isVisible: z.boolean().optional(),
  hiddenReason: z.string().max(200).optional(),
});

const tileSchema = z.object({
  id: z.string().min(1),
  tileType: z.enum([
    "product",
    "category",
    "collection",
    "navigation",
    "action",
    "info",
    "payment",
  ]),
  label: localizedLabelSchema,
  size: z.enum(["small", "medium", "large", "wide"]),
  colorToken: z.string().optional(),
  icon: z.string().optional(),
  imagePath: z.string().nullable().optional(),
  itemId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  productGroupId: z.string().uuid().optional(),
  targetScreenId: z.string().optional(),
  displayMode: z.enum(["screen", "grid", "search"]).optional(),
  defaultQuantity: z.number().positive().optional(),
  promptQuantity: z.boolean().optional(),
  showPrice: z.boolean().optional(),
  showStockIndicator: z.boolean().optional(),
  actionKey: z.string().optional(),
  actionPayload: z.record(z.string(), z.unknown()).optional(),
  requiredPermission: posPermissionSchema.optional(),
  visual: tileVisualSchema.optional(),
  visibility: tileVisibilitySchema.optional(),
});

const tileGroupSchema = z.object({
  id: z.string().min(1),
  label: localizedLabelSchema,
  visual: z
    .object({
      backgroundColor: z.string().optional(),
      textColor: z.string().optional(),
      borderColor: z.string().optional(),
    })
    .optional(),
  isVisible: z.boolean().optional(),
  tiles: z.array(tileSchema),
});

const regionSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    "tile-grid",
    "tile_grid",
    "action_bar",
    "info_panel",
    "product_search",
    "cart_summary",
  ]),
  columns: z.number().int().min(1).max(8).optional(),
  tileGroups: z.array(tileGroupSchema).optional(),
  tiles: z.array(tileSchema).optional(),
});

const screenSchema = z.object({
  id: z.string().min(1),
  label: localizedLabelSchema,
  parentScreenId: z.string().nullable().optional(),
  defaultColumns: z.number().int().min(1).max(8).optional(),
  regions: z.array(regionSchema).min(1),
});

const tabSchema = z.object({
  id: z.string().min(1),
  label: localizedLabelSchema,
  icon: z.string().optional(),
  targetScreenId: z.string().min(1),
  sortOrder: z.number().int(),
  visibilityCondition: z.string().nullable().optional(),
});

export const posDashboardLayoutSchema = z
  .object({
    version: z.literal(1),
    publishedVersion: z.number().int().positive().nullable().optional(),
    settings: z
      .object({
        tabMode: z.enum(["top", "left"]).optional(),
        defaultScreenId: z.string().optional(),
        tileDensity: z.enum(["compact", "comfortable", "large"]).optional(),
        showSearchAlways: z.boolean().optional(),
        showBarcodeInputAlways: z.boolean().optional(),
      })
      .optional(),
    tabs: z.array(tabSchema).optional(),
    screens: z.array(screenSchema).min(1),
    defaultScreenId: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    const screenIds = new Set(value.screens.map((screen) => screen.id));
    const defaultScreenId =
      value.settings?.defaultScreenId ?? value.defaultScreenId;

    if (defaultScreenId && !screenIds.has(defaultScreenId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "default-screen-missing",
        path: value.settings?.defaultScreenId
          ? ["settings", "defaultScreenId"]
          : ["defaultScreenId"],
      });
    }

    value.tabs?.forEach((tab, tabIndex) => {
      if (!screenIds.has(tab.targetScreenId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "tab-target-screen-missing",
          path: ["tabs", tabIndex, "targetScreenId"],
        });
      }
    });

    value.screens.forEach((screen, screenIndex) => {
      screen.regions.forEach((region, regionIndex) => {
        const tiles = [
          ...(region.tiles ?? []),
          ...(region.tileGroups ?? []).flatMap((group) => group.tiles),
        ];
        tiles.forEach((tile, tileIndex) => {
          if (
            tile.tileType === "navigation" &&
            (!tile.targetScreenId || !screenIds.has(tile.targetScreenId))
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "target-screen-missing",
              path: [
                "screens",
                screenIndex,
                "regions",
                regionIndex,
                "tiles",
                tileIndex,
                "targetScreenId",
              ],
            });
          }
          if (tile.tileType === "product" && !tile.itemId) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "product-tile-item-missing",
              path: [
                "screens",
                screenIndex,
                "regions",
                regionIndex,
                "tiles",
                tileIndex,
                "itemId",
              ],
            });
          }
          if (tile.tileType === "category" && !tile.categoryId) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "category-tile-category-missing",
              path: [
                "screens",
                screenIndex,
                "regions",
                regionIndex,
                "tiles",
                tileIndex,
                "categoryId",
              ],
            });
          }
          if (tile.tileType === "collection" && !tile.productGroupId) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "collection-tile-group-missing",
              path: [
                "screens",
                screenIndex,
                "regions",
                regionIndex,
                "tiles",
                tileIndex,
                "productGroupId",
              ],
            });
          }
          if (
            (tile.tileType === "action" || tile.tileType === "payment") &&
            !tile.actionKey
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "action-key-missing",
              path: [
                "screens",
                screenIndex,
                "regions",
                regionIndex,
                "tiles",
                tileIndex,
                "actionKey",
              ],
            });
          }
        });
      });
    });
  });

export const savePosDashboardLayoutSchema = z.object({
  name: z.string().min(2).max(120),
  branchId: z.string().uuid().nullable().optional(),
  terminalId: z.string().uuid().nullable().optional(),
  isDefault: z.boolean().default(false),
  publish: z.boolean().optional().default(false),
  layoutSchema: posDashboardLayoutSchema,
});

export const posTerminalFormSchema = z.object({
  terminalId: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(40),
  branchId: z.string().uuid(),
  defaultInventoryLocationId: z.string().uuid().nullable().optional(),
  assignedLayoutId: z.string().uuid().nullable().optional(),
  requireOpenSession: z.boolean().default(true),
  isActive: z.boolean().default(true),
  receiptPrinterEnabled: z.boolean().default(false),
  receiptPaperWidth: z.enum(["58mm", "80mm"]).default("80mm"),
  cashDrawerEnabled: z.boolean().default(false),
  openDrawerOnCashSale: z.boolean().default(false),
  barcodeScannerEnabled: z.boolean().default(true),
  scannerMode: z.literal("keyboard_input").default("keyboard_input"),
});

export type OpenRegisterSessionValues = z.infer<
  typeof openRegisterSessionSchema
>;
export type CloseRegisterSessionValues = z.infer<
  typeof closeRegisterSessionSchema
>;
export type CompletePosSaleValues = z.infer<typeof completePosSaleSchema>;
export type SaveRestaurantOrderValues = z.infer<
  typeof saveRestaurantOrderSchema
>;
export type ReprintReceiptValues = z.infer<typeof reprintReceiptSchema>;
export type LogReceiptPrintValues = z.infer<typeof logReceiptPrintSchema>;
export type HoldPosSaleValues = z.infer<typeof holdPosSaleSchema>;
export type HeldSaleIdValues = z.infer<typeof heldSaleIdSchema>;
export type ListHeldPosSalesValues = z.infer<typeof listHeldPosSalesSchema>;
export type LookupPosReturnValues = z.infer<typeof lookupPosReturnSchema>;
export type CompletePosReturnValues = z.infer<typeof completePosReturnSchema>;
export type OpenCashDrawerValues = z.infer<typeof openCashDrawerSchema>;
export type SavePosDashboardLayoutValues = z.infer<
  typeof savePosDashboardLayoutSchema
>;
export type PosTerminalFormValues = z.infer<typeof posTerminalFormSchema>;
export type PosDashboardLayoutValues = PosDashboardLayoutSchema;
export type PosLocale = Locale;

export const previewPosCartSchema = z.object({
  customerId: z.string().uuid().nullable().optional(),
  locale: z.enum(["en", "de", "fr"]),
  lines: z.array(posCartLineSchema).min(1),
});
