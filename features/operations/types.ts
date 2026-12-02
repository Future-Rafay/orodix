export type FulfillmentRecord = {
  id: string;
  tenant_id: string;
  sales_document_id: string;
  channel: string;
  source_branch_id: string | null;
  source_location_id: string | null;
  fulfillment_method: "immediate_handover" | "pickup" | "shipment" | "local_delivery" | "manual_issue";
  status:
    | "unfulfilled"
    | "allocated"
    | "picking"
    | "packed"
    | "ready_for_pickup"
    | "shipped"
    | "delivered"
    | "completed"
    | "canceled"
    | "partially_fulfilled";
  assigned_to: string | null;
  scheduled_at: string | null;
  completed_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type InventoryReservationRecord = {
  id: string;
  tenant_id: string;
  item_id: string;
  branch_id: string;
  location_id: string | null;
  source_document_id: string | null;
  source_document_line_id: string | null;
  source_type: string;
  reserved_quantity: number;
  fulfilled_quantity: number;
  released_quantity: number;
  status: "active" | "partially_fulfilled" | "fulfilled" | "released" | "expired" | "canceled";
  expires_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type InventoryAllocationRecord = {
  id: string;
  tenant_id: string;
  reservation_id: string | null;
  fulfillment_line_id: string | null;
  item_id: string;
  branch_id: string;
  location_id: string;
  allocated_quantity: number;
  status: "allocated" | "partially_picked" | "picked" | "released" | "consumed";
  allocated_at: string;
  released_at: string | null;
  created_at: string;
  updated_at: string;
};

export type InventoryTransferRecord = {
  id: string;
  tenant_id: string;
  from_branch_id: string;
  from_location_id: string | null;
  to_branch_id: string;
  to_location_id: string | null;
  status: "draft" | "requested" | "approved" | "picking" | "in_transit" | "partially_received" | "completed" | "canceled";
  requested_by: string | null;
  approved_by: string | null;
  shipped_at: string | null;
  received_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type InventoryTransferLineRecord = {
  id: string;
  tenant_id: string;
  transfer_id: string;
  item_id: string;
  quantity_requested: number;
  quantity_sent: number;
  quantity_received: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type ReturnRecord = {
  id: string;
  tenant_id: string;
  source_sales_document_id: string;
  source_channel: string;
  branch_id: string | null;
  return_method: "refund_only" | "restock_and_refund" | "exchange" | "store_credit";
  status: "requested" | "approved" | "received" | "inspected" | "completed" | "rejected" | "canceled";
  reason_code: string | null;
  created_by: string | null;
  approved_by: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type ReturnLineRecord = {
  id: string;
  tenant_id: string;
  return_id: string;
  source_sales_document_line_id: string | null;
  item_id: string;
  quantity_returned: number;
  quantity_restocked: number;
  refund_amount: number;
  restock_condition: "sellable" | "damaged" | "open_box" | "quarantine";
  reason_code: string | null;
  created_at: string;
  updated_at: string;
};

export type PromotionRecord = {
  id: string;
  tenant_id: string;
  code: string | null;
  name: string;
  channel_scope: string[];
  priority: number;
  exclusivity_mode: "combinable" | "exclusive";
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  config: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type CouponCodeRecord = {
  id: string;
  tenant_id: string;
  promotion_id: string;
  code: string;
  usage_limit: number | null;
  per_customer_limit: number | null;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type NotificationTemplateRecord = {
  id: string;
  tenant_id: string | null;
  event_key: string;
  locale: string;
  channel: "email" | "internal" | "sms" | "webhook";
  subject: string | null;
  body: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type NotificationDeliveryRecord = {
  id: string;
  tenant_id: string | null;
  notification_event_id: string;
  channel: "email" | "internal" | "sms" | "webhook";
  recipient: string | null;
  status: "pending" | "sent" | "failed" | "canceled";
  provider_reference: string | null;
  error_message: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
};

export type PromotionApplicationInput = {
  channel: string;
  subtotal: number;
  couponCode?: string | null;
  customerId?: string | null;
};

export type PromotionApplicationResult = {
  appliedPromotionIds: string[];
  appliedCouponCode: string | null;
  discountAmount: number;
  finalSubtotal: number;
  rejectedReasons: string[];
};
