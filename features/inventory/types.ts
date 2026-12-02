export type InventoryLocationRecord = {
  id: string;
  tenant_id: string;
  branch_id: string;
  code: string;
  name: string;
  description: string | null;
  is_active: boolean;
  is_default: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type InventoryMovementRecord = {
  id: string;
  tenant_id: string;
  branch_id: string;
  location_id: string | null;
  item_id: string;
  movement_type: string;
  channel: string;
  quantity_delta: number;
  unit_snapshot: string;
  source_document_type: string;
  source_document_id: string;
  metadata: Record<string, unknown> | null;
  created_by: string | null;
  created_at: string;
};

export type StockOnHandRow = {
  branch_id: string;
  branch_name: string;
  item_id: string;
  sku: string;
  item_name: Record<string, string> | null;
  unit_of_measure: string;
  reorder_level: number | null;
  location_id: string | null;
  location_name: string;
  quantity_on_hand: number;
  last_movement_at: string | null;
};

export type SalesReportRow = {
  branch_id: string;
  branch_name: string;
  invoice_count: number;
  paid_count: number;
  overdue_count: number;
  gross_total: number;
  paid_total: number;
  outstanding_total: number;
};

export type ReceivablesReportRow = {
  invoice_id: string;
  branch_id: string;
  branch_name: string;
  document_number: string;
  customer_name: string;
  due_date: string;
  status: string;
  total_amount: number;
  paid_amount: number;
  balance_amount: number;
  days_overdue: number;
};

export type TaxReportRow = {
  tax_profile_id: string;
  tax_profile_name: string;
  tax_rate: number;
  taxable_base: number;
  tax_amount: number;
  invoice_count: number;
};
