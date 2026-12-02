import { z } from "zod";

import { locales } from "@/lib/i18n";

const invoiceLineSchema = z.object({
  lineType: z.enum(["item", "custom_text", "fee"]).optional(),
  itemId: z.string().uuid().nullable(),
  description: z.string().trim().min(1),
  quantity: z.coerce.number().positive(),
  unitSnapshot: z.string().trim().min(1),
  unitPrice: z.coerce.number().min(0),
  manualUnitPrice: z.boolean().optional(),
  discountType: z.enum(["percent", "fixed"]),
  discountValue: z.coerce.number().min(0),
  manualDiscount: z.boolean().optional(),
  taxProfileId: z.string().uuid(),
  taxMode: z.enum(["exclusive", "inclusive"]).optional(),
  sourceInventoryLocationId: z.string().uuid().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const invoiceDraftSchema = z.object({
  branchId: z.string().uuid(),
  customerId: z.string().uuid(),
  issueDate: z.string().min(1),
  dueDate: z.string().min(1).optional(),
  paymentTermsId: z.string().uuid().nullable().optional(),
  locale: z.enum(locales),
  currencyCode: z.string().trim().min(1).default("CHF"),
  invoiceDiscountType: z.enum(["percent", "fixed"]).nullable().optional(),
  // shortcut: invoice-level discount is not built yet (VAT would be charged before the discount); only 0 is accepted until it is.
  invoiceDiscountValue: z.coerce.number().min(0).max(0, "invoice-discount-not-supported").optional(),
  referenceNumber: z.string().trim().optional(),
  customerNote: z.string().trim().optional(),
  internalNote: z.string().trim().optional(),
  lines: z.array(invoiceLineSchema).min(1),
});

export const paymentSchema = z.object({
  paymentDate: z.string().min(1),
  method: z.string().trim().min(1),
  amount: z.coerce.number().positive(),
  reference: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

export const reminderSettingsSchema = z.object({
  defaultFee: z.coerce.number().min(0),
  intervalDays: z.coerce.number().int().min(1),
  senderName: z.string().trim().optional(),
  senderEmail: z.email().optional().or(z.literal("")),
});

export const reminderSendSchema = z.object({
  reminderLevel: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  sendVia: z.enum(["email", "print", "mark_only"]).default("mark_only"),
  notes: z.string().trim().optional(),
});

export type InvoiceDraftValues = z.input<typeof invoiceDraftSchema>;
export type PaymentFormValues = z.input<typeof paymentSchema>;
export type ReminderSettingsValues = z.input<typeof reminderSettingsSchema>;
export type ReminderSendValues = z.input<typeof reminderSendSchema>;
