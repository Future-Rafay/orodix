import { z } from "zod";

export const createReservationSchema = z.object({
  tenantId: z.string().uuid(),
  itemId: z.string().uuid(),
  branchId: z.string().uuid(),
  locationId: z.string().uuid().optional().nullable(),
  sourceDocumentId: z.string().uuid().optional().nullable(),
  sourceDocumentLineId: z.string().uuid().optional().nullable(),
  sourceType: z.string().trim().min(1).max(80),
  reservedQuantity: z.coerce.number().positive(),
  expiresAt: z.string().trim().optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
});

export const createTransferSchema = z.object({
  tenantId: z.string().uuid(),
  fromBranchId: z.string().uuid(),
  fromLocationId: z.string().uuid().optional().nullable(),
  toBranchId: z.string().uuid(),
  toLocationId: z.string().uuid().optional().nullable(),
  itemId: z.string().uuid(),
  quantityRequested: z.coerce.number().positive(),
  notes: z.string().trim().max(500).optional().default(""),
});

export const sendTransferSchema = z.object({
  transferId: z.string().uuid(),
  quantitySent: z.coerce.number().positive(),
});

export const receiveTransferSchema = z.object({
  transferId: z.string().uuid(),
  quantityReceived: z.coerce.number().positive(),
});

export const createReturnSchema = z.object({
  tenantId: z.string().uuid(),
  sourceSalesDocumentId: z.string().uuid(),
  sourceChannel: z.enum(["invoice", "pos", "ecommerce"]),
  branchId: z.string().uuid().optional().nullable(),
  returnMethod: z.enum(["refund_only", "restock_and_refund", "exchange", "store_credit"]),
  itemId: z.string().uuid(),
  sourceSalesDocumentLineId: z.string().uuid().optional().nullable(),
  quantityReturned: z.coerce.number().positive(),
  refundAmount: z.coerce.number().nonnegative(),
  reasonCode: z.string().trim().max(80).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
});

export const completeReturnSchema = z.object({
  returnId: z.string().uuid(),
  quantityRestocked: z.coerce.number().nonnegative(),
  refundAmount: z.coerce.number().nonnegative(),
  restockCondition: z.enum(["sellable", "damaged", "open_box", "quarantine"]),
});

export const createPromotionSchema = z.object({
  tenantId: z.string().uuid(),
  code: z.string().trim().max(80).optional().default(""),
  name: z.string().trim().min(2).max(160),
  channelScope: z.array(z.enum(["invoice", "pos", "ecommerce"])).min(1),
  priority: z.coerce.number().int().min(0).default(100),
  exclusivityMode: z.enum(["combinable", "exclusive"]).default("combinable"),
  discountType: z.enum(["percent", "fixed"]),
  discountValue: z.coerce.number().positive(),
  minSubtotal: z.coerce.number().nonnegative().default(0),
});

export const createCouponCodeSchema = z.object({
  tenantId: z.string().uuid(),
  promotionId: z.string().uuid(),
  code: z.string().trim().min(2).max(80),
  usageLimit: z.coerce.number().int().positive().optional().nullable(),
  perCustomerLimit: z.coerce.number().int().positive().optional().nullable(),
});

export const createNotificationTemplateSchema = z.object({
  tenantId: z.string().uuid(),
  eventKey: z.string().trim().min(2).max(120),
  locale: z.enum(["en", "de", "fr"]),
  channel: z.enum(["email", "internal", "sms", "webhook"]),
  subject: z.string().trim().max(200).optional().default(""),
  body: z.string().trim().min(2).max(4000),
});
