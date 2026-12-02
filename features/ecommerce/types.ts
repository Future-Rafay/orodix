import type { ItemRecord, TranslatedText } from "@/features/catalog/types";
import type { CustomerRecord } from "@/features/customers/types";

export type StorefrontRecord = {
  id: string;
  tenant_id: string;
  code: string;
  name: string;
  default_locale: "en" | "de" | "fr";
  active_locales: string[];
  currency_code: string;
  is_active: boolean;
  theme_config: Record<string, unknown>;
  checkout_config: Record<string, unknown>;
  seo_defaults: Record<string, unknown>;
  legal_config: Record<string, unknown>;
  stock_display_policy: "show_available_only" | "show_all" | "hide_numbers";
  created_at: string;
  updated_at: string;
};

export type StorefrontPublicationRecord = {
  id: string;
  tenant_id: string;
  storefront_id: string;
  item_id: string;
  status: "draft" | "published" | "unpublished" | "archived";
  is_visible: boolean;
  available_from: string | null;
  available_to: string | null;
  featured_rank: number | null;
  storefront_category_slug: string | null;
  seo_slug: string;
  sort_order: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type StorefrontContentTranslationRecord = {
  id: string;
  publication_id: string;
  locale: "en" | "de" | "fr";
  title: string | null;
  short_description: string | null;
  long_description: string | null;
  seo_title: string | null;
  seo_description: string | null;
  slug: string | null;
  hero_image_path: string | null;
  badge_label: string | null;
  created_at: string;
  updated_at: string;
};

export type StorefrontNavigationNodeRecord = {
  id: string;
  tenant_id: string;
  storefront_id: string;
  parent_id: string | null;
  node_type: "category" | "collection" | "custom_page" | "external_link" | "search_preset";
  target_ref: string | null;
  sort_order: number;
  is_visible: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type StorefrontNavigationLabelRecord = {
  id: string;
  node_id: string;
  locale: "en" | "de" | "fr";
  label: string;
  created_at: string;
  updated_at: string;
};

export type ProductGroupRecord = {
  id: string;
  tenant_id: string;
  code: string;
  name: string;
  group_type: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ProductGroupItemRecord = {
  id: string;
  tenant_id: string;
  product_group_id: string;
  item_id: string;
  sort_order: number;
  created_at: string;
};

export type CartRecord = {
  id: string;
  tenant_id: string;
  storefront_id: string;
  session_key: string | null;
  customer_id: string | null;
  locale_code: "en" | "de" | "fr";
  currency_code: string;
  status: "active" | "converted" | "abandoned" | "expired";
  expires_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CartLineRecord = {
  id: string;
  tenant_id: string;
  cart_id: string;
  publication_id: string;
  item_id: string;
  quantity: number;
  preview_unit_price: number | null;
  preview_tax_amount: number | null;
  preview_line_total: number | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type CheckoutSessionRecord = {
  id: string;
  tenant_id: string;
  storefront_id: string;
  cart_id: string | null;
  status: "initiated" | "submitted" | "completed" | "failed" | "expired";
  payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type EcommerceOrderMetadataRecord = {
  id: string;
  tenant_id: string;
  sales_document_id: string;
  storefront_id: string;
  checkout_session_id: string | null;
  fulfillment_status: string;
  customer_email: string | null;
  shipping_payload: Record<string, unknown> | null;
  billing_payload: Record<string, unknown> | null;
  payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type StorefrontCatalogCard = {
  publicationId: string;
  storefrontId: string;
  storefrontCode: string;
  itemId: string;
  slug: string;
  title: string;
  shortDescription: string;
  price: number;
  currencyCode: string;
  sku: string;
  imagePath: string | null;
  badge: string | null;
  categoryLabel: string;
  categorySlug: string | null;
  availabilityLabel: string;
  isInStock: boolean;
  itemType: ItemRecord["item_type"];
  featuredRank: number | null;
  sortOrder: number;
};

export type StorefrontProductDetail = {
  publicationId: string;
  storefront: StorefrontRecord;
  item: ItemRecord;
  slug: string;
  title: string;
  shortDescription: string;
  longDescription: string;
  seoTitle: string;
  seoDescription: string;
  badge: string | null;
  heroImagePath: string | null;
  price: number;
  taxRate: number;
  currencyCode: string;
  isInStock: boolean;
  availabilityLabel: string;
  categoryLabel: string;
  categorySlug: string | null;
};

export type StorefrontNavNode = {
  id: string;
  parentId: string | null;
  type: StorefrontNavigationNodeRecord["node_type"];
  targetRef: string | null;
  sortOrder: number;
  label: string;
};

export type EcommerceCartLine = {
  lineId: string;
  publicationId: string;
  itemId: string;
  slug: string;
  title: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  taxAmount: number;
  lineTotal: number;
  currencyCode: string;
  imagePath: string | null;
  availabilityLabel: string;
  isInStock: boolean;
};

export type EcommerceCart = {
  cartId: string;
  storefront: StorefrontRecord;
  localeCode: "en" | "de" | "fr";
  sessionKey: string;
  lines: EcommerceCartLine[];
  subtotal: number;
  tax: number;
  total: number;
  itemCount: number;
};

export type EcommerceOrderListRow = {
  invoiceId: string;
  documentNumber: string | null;
  storefrontName: string;
  customerName: string;
  customerEmail: string;
  status: string;
  fulfillmentStatus: string;
  totalAmount: number;
  createdAt: string;
};

export type EcommerceOrderDetail = {
  invoiceId: string;
  documentNumber: string | null;
  status: string;
  salesChannel: string;
  createdAt: string;
  totalAmount: number;
  currencyCode: string;
  customer: CustomerRecord | null;
  metadata: EcommerceOrderMetadataRecord | null;
  lines: Array<{
    id: string;
    description: string;
    quantity: number;
    unit_price: number;
    line_tax_amount: number;
    line_total: number;
    line_snapshot: Record<string, unknown> | null;
  }>;
};

export type EcommerceResolvedLine = {
  publicationId: string;
  itemId: string;
  slug: string;
  description: string;
  quantity: number;
  unitSnapshot: string;
  unitPrice: number;
  discountType: "fixed" | "percent";
  discountValue: number;
  taxProfileId: string;
  taxRate: number;
  lineSubtotal: number;
  lineDiscountAmount: number;
  lineTaxAmount: number;
  lineTotal: number;
  metadata: {
    track_inventory: boolean;
    price_source: string;
  };
};

export type EcommerceCustomerPayload = {
  fullName: string;
  companyName?: string;
  email: string;
  phone: string;
  billingAddress: Record<string, string>;
  shippingAddress?: Record<string, string>;
  orderNote?: string;
};

export type TranslatedFields = {
  title?: string | null;
  short_description?: string | null;
  long_description?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  slug?: string | null;
  hero_image_path?: string | null;
  badge_label?: string | null;
};

export type StorefrontTranslationBundle = {
  storefrontTranslation?: TranslatedFields | null;
  sharedItemTranslation?: {
    title?: string | null;
    short_description?: string | null;
    long_description?: string | null;
  } | null;
  fallbackItemTranslation?: {
    title?: string | null;
    short_description?: string | null;
    long_description?: string | null;
  } | null;
  locale: "en" | "de" | "fr";
  defaultLocale: "en" | "de" | "fr";
};

export type NamedTranslations = Partial<TranslatedText>;
