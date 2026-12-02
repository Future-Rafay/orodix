import type { Locale } from "@/lib/i18n";

export type InvoiceStatus =
  | "draft"
  | "issued"
  | "sent"
  | "partially_paid"
  | "paid"
  | "overdue"
  | "void"
  | "canceled"
  | "partially_credited"
  | "credited";
export type DiscountType = "percent" | "fixed";
export type TaxMode = "exclusive" | "inclusive";
export type InvoiceLineType = "item" | "custom_text" | "fee";

export type InvoiceRecord = {
  id: string;
  tenant_id: string;
  branch_id: string;
  customer_id: string;
  payment_terms_id?: string | null;
  status: InvoiceStatus;
  sales_channel?: string;
  document_number: string | null;
  issue_date: string;
  due_date: string;
  document_locale: Locale;
  locale_code?: Locale;
  reference_number: string | null;
  customer_note: string | null;
  internal_note: string | null;
  currency_code: string;
  subtotal_amount: number;
  line_discount_amount_total?: number;
  invoice_discount_amount?: number;
  invoice_discount_type?: DiscountType | null;
  invoice_discount_value?: number;
  discount_amount: number;
  tax_amount: number;
  fee_amount: number;
  total_amount: number;
  paid_amount: number;
  balance_amount: number;
  reminder_fee_override: number | null;
  issued_at: string | null;
  issued_by: string | null;
  sent_at?: string | null;
  last_emailed_at?: string | null;
  last_printed_at?: string | null;
  email_recipient_snapshot?: string | null;
  voided_at?: string | null;
  snapshot_data: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};

export type InvoiceLineRecord = {
  id: string;
  tenant_id: string;
  invoice_id: string;
  sort_order: number;
  line_no?: number;
  line_type?: InvoiceLineType;
  item_id: string | null;
  description: string;
  quantity: number;
  unit_snapshot: string;
  unit_price: number;
  discount_type: DiscountType;
  discount_value: number;
  tax_profile_id: string;
  tax_rate: number;
  line_subtotal: number;
  line_discount_amount: number;
  line_tax_amount: number;
  line_total: number;
  source_inventory_location_id?: string | null;
  metadata?: Record<string, unknown> | null;
  line_snapshot: Record<string, unknown> | null;
  created_at: string;
};

export type InvoiceStatusHistoryRecord = {
  id: string;
  tenant_id: string;
  invoice_id: string;
  status: InvoiceStatus;
  note: string | null;
  created_by: string | null;
  created_at: string;
};

export type InvoicePaymentRecord = {
  id: string;
  tenant_id: string;
  invoice_id: string;
  payment_date: string;
  payment_method: string;
  amount: number;
  reference: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
};

export type PaymentAllocationRecord = {
  id: string;
  tenant_id: string;
  payment_id: string;
  invoice_id: string;
  allocated_amount: number;
  currency_code: string;
  created_by: string | null;
  created_at: string;
};

export type ReminderLogRecord = {
  id: string;
  tenant_id: string;
  invoice_id: string;
  reminder_level: number;
  locale_snapshot: Locale;
  fee_amount: number;
  notes: string | null;
  created_by: string | null;
  created_at: string;
};

export type ReminderSettingsRecord = {
  id: string;
  tenant_id: string;
  default_fee: number;
  interval_days: number;
  sender_name: string | null;
  sender_email: string | null;
  created_at: string;
  updated_at: string;
};

export type ActivityLogRecord = {
  id: string;
  tenant_id: string;
  entity_type: string;
  entity_id: string;
  action_type: string;
  actor_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

export type DocumentDeliveryLogRecord = {
  id: string;
  tenant_id: string;
  sales_document_id?: string | null;
  delivery_type?: "email" | "print" | "download" | null;
  recipient_email?: string | null;
  locale_code?: Locale | null;
  document_type: "invoice";
  document_id: string;
  channel: "email" | "print" | "download";
  status: "pending" | "sent" | "failed" | "printed" | "downloaded";
  recipient: string | null;
  provider: string | null;
  provider_reference: string | null;
  error_message: string | null;
  metadata: Record<string, unknown> | null;
  created_by: string | null;
  created_at: string;
};

export type SubscriptionRecord = {
  id: string;
  tenant_id: string;
  monthly_invoice_quota: number;
  status: "active" | "past_due" | "cancelled";
  current_period_start: string;
  created_at: string;
};

export type SubscriptionUsageRecord = {
  id: string;
  tenant_id: string;
  usage_month: string;
  invoices_issued: number;
  created_at: string;
  updated_at: string;
};

export type InvoiceSummary = {
  subtotal: number;
  lineDiscountTotal: number;
  invoiceDiscount: number;
  discount: number;
  tax: number;
  fees: number;
  total: number;
  paid: number;
  balance: number;
};

export type InvoiceLineInput = {
  lineType?: InvoiceLineType;
  itemId: string | null;
  description: string;
  quantity: number;
  unitSnapshot: string;
  unitPrice: number;
  manualUnitPrice?: boolean;
  discountType: DiscountType;
  discountValue: number;
  manualDiscount?: boolean;
  taxProfileId: string;
  taxMode?: TaxMode;
  sourceInventoryLocationId?: string | null;
  metadata?: Record<string, unknown>;
};

export type InvoiceDraftInput = {
  branchId: string;
  customerId: string;
  issueDate: string;
  dueDate?: string;
  paymentTermsId?: string | null;
  locale: Locale;
  currencyCode?: string;
  invoiceDiscountType?: DiscountType | null;
  invoiceDiscountValue?: number;
  referenceNumber?: string;
  customerNote?: string;
  internalNote?: string;
  lines: InvoiceLineInput[];
};

export type InvoiceWorkflowSettingsRecord = {
  id: string;
  tenant_id: string;
  post_stock_on_issue: boolean;
  issued_template_version: string;
  created_at: string;
  updated_at: string;
};
