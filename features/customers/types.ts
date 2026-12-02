export type AddressRecord = {
  company?: string;
  contactName?: string;
  line1: string;
  line2?: string;
  postalCode: string;
  city: string;
  region?: string;
  country: string;
};

export type PaymentTermRecord = {
  id: string;
  tenant_id: string;
  name: string;
  days_due: number;
  description?: string | null;
  is_default?: boolean;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
};

export type CustomerGroupRecord = {
  id: string;
  tenant_id: string;
  name: string;
  default_discount_percent?: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
};

export type CustomerItemPriceRecord = {
  id: string;
  tenant_id: string;
  customer_id: string;
  item_id: string;
  fixed_price: number | null;
  discount_percent: number | null;
  created_at?: string;
};

export type CustomerGroupItemPriceRecord = {
  id: string;
  tenant_id: string;
  customer_group_id: string;
  item_id: string;
  fixed_price: number | null;
  discount_percent: number | null;
  created_at?: string;
};

export type CustomerRecord = {
  id: string;
  tenant_id: string;
  customer_code: string;
  display_name: string;
  legal_name: string | null;
  email: string;
  phone: string;
  tax_number: string | null;
  customer_group_id: string;
  default_payment_terms_id: string;
  default_discount_percent: number;
  reminder_fee_override: number | null;
  reminders_disabled: boolean;
  preferred_locale: "en" | "de" | "fr";
  billing_address: AddressRecord;
  shipping_address: AddressRecord;
  is_active: boolean;
  marketing_consent_at?: string | null;
  marketing_opt_out_at?: string | null;
  created_at: string;
  updated_at: string;
};
