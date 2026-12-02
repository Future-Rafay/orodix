import { z } from "zod";

import { locales } from "@/lib/i18n";

const addressSchema = z.object({
  company: z.string().trim().optional(),
  contactName: z.string().trim().optional(),
  line1: z.string().trim().min(1),
  line2: z.string().trim().optional(),
  postalCode: z.string().trim().min(1),
  city: z.string().trim().min(1),
  region: z.string().trim().optional(),
  country: z.string().trim().min(2),
});

export const customerSchema = z.object({
  customerCode: z.string().trim().min(1).max(48),
  displayName: z.string().trim().min(1).max(140),
  legalName: z.string().trim().optional(),
  email: z.email(),
  phone: z.string().trim().min(1).max(40),
  taxNumber: z.string().trim().optional(),
  customerGroupId: z.string().uuid(),
  defaultPaymentTermId: z.string().uuid(),
  defaultDiscountPercent: z.coerce.number().min(0).max(100),
  reminderFeeOverride: z.union([z.coerce.number().min(0), z.nan()]).optional(),
  remindersDisabled: z.boolean(),
  preferredLocale: z.enum(locales),
  isActive: z.boolean(),
  marketingConsent: z.boolean().optional(),
  billingAddress: addressSchema,
  shippingAddress: addressSchema,
});

export const customerGroupSchema = z.object({
  name: z.string().trim().min(1).max(120),
  defaultDiscountPercent: z.coerce.number().min(0).max(100),
  isActive: z.boolean(),
});

export const paymentTermSchema = z.object({
  name: z.string().trim().min(1).max(120),
  daysDue: z.coerce.number().int().min(0).max(3650),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  isDefault: z.boolean(),
  isActive: z.boolean(),
});

const optionalPricingNumber = z.union([z.coerce.number().min(0), z.nan()]).optional();

export const customerItemPriceSchema = z
  .object({
    itemId: z.string().uuid(),
    fixedPrice: optionalPricingNumber,
    discountPercent: optionalPricingNumber,
  })
  .refine(
    (value) =>
      (typeof value.fixedPrice === "number" && !Number.isNaN(value.fixedPrice)) ||
      (typeof value.discountPercent === "number" && !Number.isNaN(value.discountPercent)),
    {
      message: "At least one pricing override is required.",
      path: ["fixedPrice"],
    },
  )
  .refine(
    (value) =>
      !(typeof value.discountPercent === "number" && !Number.isNaN(value.discountPercent)) ||
      value.discountPercent <= 100,
    {
      message: "Discount percent must not exceed 100.",
      path: ["discountPercent"],
    },
  );

export const customerGroupItemPriceSchema = customerItemPriceSchema;

export type CustomerFormValues = z.input<typeof customerSchema>;
export type CustomerGroupFormValues = z.input<typeof customerGroupSchema>;
export type PaymentTermFormValues = z.input<typeof paymentTermSchema>;
export type CustomerItemPriceFormValues = z.input<typeof customerItemPriceSchema>;
export type CustomerGroupItemPriceFormValues = z.input<typeof customerGroupItemPriceSchema>;
