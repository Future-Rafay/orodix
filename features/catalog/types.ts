export type TranslatedText = {
  en: string;
  de?: string;
  fr?: string;
};

export type CatalogCategoryRecord = {
  id: string;
  tenant_id: string;
  code: string;
  parent_id: string | null;
  level: "category" | "subcategory";
  is_active: boolean;
  name_translations: TranslatedText;
  created_at: string;
  updated_at?: string;
};

export type TaxProfileRecord = {
  id: string;
  tenant_id: string;
  code: string;
  name: string;
  rate_percent: number;
  mode: "exclusive" | "inclusive";
  is_default: boolean;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
};

export type ItemRecord = {
  id: string;
  tenant_id: string;
  sku: string;
  barcode: string | null;
  item_type: "product" | "service" | "bundle";
  name_translations: TranslatedText;
  description_translations: Partial<TranslatedText> | null;
  category_id: string;
  subcategory_id: string | null;
  unit_of_measure: string;
  tax_profile_id: string;
  base_price: number;
  cost_price: number | null;
  track_inventory: boolean;
  allow_negative_stock: boolean;
  reorder_level: number | null;
  is_active: boolean;
  allow_sales_invoice?: boolean;
  allow_sales_pos?: boolean;
  allow_sales_ecommerce?: boolean;
  show_in_pos?: boolean;
  is_pos_pinned?: boolean;
  is_pos_favorite?: boolean;
  is_daily_special?: boolean;
  pos_sort_order?: number | null;
  requires_weight_prompt?: boolean;
  prompt_quantity?: boolean;
  prompt_note?: boolean;
  is_weighted_item?: boolean;
  requires_serial_number?: boolean;
  requires_imei?: boolean;
  requires_batch_number?: boolean;
  requires_expiry_date?: boolean;
  requires_kitchen?: boolean;
  requires_modifier_selection?: boolean;
  has_warranty?: boolean;
  warranty_months?: number | null;
  age_restricted?: boolean;
  minimum_age?: number | null;
  preparation_time_minutes?: number | null;
  kitchen_station?: string | null;
  available_from_time?: string | null;
  available_to_time?: string | null;
  pos_variant_options?: Array<{
    id: string;
    label: TranslatedText;
    priceDelta?: number;
    skuSuffix?: string;
  }> | null;
  pos_bundle_config?: Record<string, unknown> | null;
  pos_sales_count?: number;
  image_path: string | null;
  created_at: string;
  updated_at: string;
};
