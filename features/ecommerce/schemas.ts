import { z } from "zod";

const addressSchema = z.object({
  line1: z.string().min(1),
  line2: z.string().optional().default(""),
  postalCode: z.string().min(1),
  city: z.string().min(1),
  country: z.string().min(1),
});

export const storefrontSchema = z.object({
  code: z.string().trim().min(2).max(40).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(120),
  defaultLocale: z.enum(["en", "de", "fr"]).default("en"),
  currencyCode: z.string().trim().min(3).max(3).default("CHF"),
  stockDisplayPolicy: z.enum(["show_available_only", "show_all", "hide_numbers"]).default("show_available_only"),
});

export const storefrontThemeSchema = z.object({
  primaryColor: z.string().trim().min(3).max(32),
  secondaryColor: z.string().trim().min(3).max(32),
  surfaceStyle: z.string().trim().min(3).max(32),
  typography: z.string().trim().min(3).max(64),
});

export const productGroupSchema = z.object({
  code: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).max(160),
  groupType: z.string().trim().min(1).max(60).default("manual"),
  isActive: z.boolean(),
});

export const productGroupItemSchema = z.object({
  itemId: z.string().uuid(),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const storefrontPublicationSchema = z.object({
  storefrontId: z.string().uuid(),
  itemId: z.string().uuid(),
  status: z.enum(["draft", "published", "unpublished", "archived"]).default("published"),
  seoSlug: z.string().trim().min(2).max(160).regex(/^[a-z0-9-]+$/),
  categorySlug: z.string().trim().max(160).optional().default(""),
  featuredRank: z.coerce.number().int().nullable().optional(),
});

export const storefrontNavigationSchema = z.object({
  storefrontId: z.string().uuid(),
  parentId: z.string().uuid().optional().nullable(),
  nodeType: z.enum(["category", "collection", "custom_page", "external_link", "search_preset"]),
  targetRef: z.string().trim().min(1).max(240),
  labelEn: z.string().trim().min(1).max(120),
  labelDe: z.string().trim().optional().default(""),
  labelFr: z.string().trim().optional().default(""),
});

export const addToCartSchema = z.object({
  storefrontCode: z.string().trim().min(1),
  publicationId: z.string().uuid(),
  quantity: z.coerce.number().positive(),
  locale: z.enum(["en", "de", "fr"]).default("en"),
});

export const updateCartSchema = z.object({
  storefrontCode: z.string().trim().min(1),
  locale: z.enum(["en", "de", "fr"]).default("en"),
  lines: z.array(
    z.object({
      lineId: z.string().uuid(),
      quantity: z.coerce.number().nonnegative(),
    }),
  ),
});

export const checkoutCustomerSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  companyName: z.string().trim().max(160).optional().default(""),
  email: z.string().email(),
  phone: z.string().trim().min(4).max(40),
  billingAddress: addressSchema,
  shippingAddress: addressSchema.optional(),
  orderNote: z.string().trim().max(500).optional().default(""),
});

export const createCheckoutSessionSchema = z.object({
  storefrontCode: z.string().trim().min(1),
  locale: z.enum(["en", "de", "fr"]).default("en"),
  paymentOption: z.string().trim().min(1).max(80),
  customer: checkoutCustomerSchema,
});

export const createEcommerceOrderSchema = z.object({
  storefrontCode: z.string().trim().min(1),
  locale: z.enum(["en", "de", "fr"]).default("en"),
  checkoutSessionId: z.string().uuid(),
  paymentProvider: z.string().trim().min(1).max(80),
  paymentStatus: z.enum(["initiated", "authorized", "captured", "failed", "canceled"]).default("initiated"),
  providerReference: z.string().trim().max(160).optional().default(""),
});

export type StorefrontValues = z.infer<typeof storefrontSchema>;
export type StorefrontThemeValues = z.infer<typeof storefrontThemeSchema>;
export type ProductGroupValues = z.input<typeof productGroupSchema>;
export type ProductGroupItemValues = z.input<typeof productGroupItemSchema>;
export type StorefrontPublicationValues = z.infer<typeof storefrontPublicationSchema>;
export type StorefrontNavigationValues = z.infer<typeof storefrontNavigationSchema>;
export type AddToCartValues = z.infer<typeof addToCartSchema>;
export type UpdateCartValues = z.infer<typeof updateCartSchema>;
export type CheckoutCustomerValues = z.infer<typeof checkoutCustomerSchema>;
export type CreateCheckoutSessionValues = z.infer<typeof createCheckoutSessionSchema>;
export type CreateEcommerceOrderValues = z.infer<typeof createEcommerceOrderSchema>;
