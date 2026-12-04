import { cache } from "react";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  FulfillmentRecord,
  InventoryTransferLineRecord,
  InventoryTransferRecord,
  NotificationDeliveryRecord,
  NotificationTemplateRecord,
  PromotionRecord,
  ReturnLineRecord,
  ReturnRecord,
} from "@/features/operations/types";
import { fetchAllRows } from "@/lib/postgrest";
import { takeSingle } from "@/lib/utils";


export const getOperationsLookups = cache(async function getOperationsLookups(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const [
    { data: branches, error: branchError },
    { data: locations, error: locationError },
    { data: items, error: itemError },
    { data: invoices, error: invoiceError },
  ] = await Promise.all([
    supabase.from("branches").select("id, code, name").eq("tenant_id", tenantId).order("name"),
    supabase
      .from("inventory_locations")
      .select("id, branch_id, code, name")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("name"),
    fetchAllRows((from, to) =>
      supabase
        .from("catalog_items")
        .select("id, sku, name_translations")
        .eq("tenant_id", tenantId)
        .eq("is_active", true)
        .order("sku")
        .order("id")
        .range(from, to),
    ).then((data) => ({ data, error: null })),
    supabase
      .from("invoices")
      .select("id, document_number, sales_channel, customer:customers(display_name)")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (branchError) throw branchError;
  if (locationError) throw locationError;
  if (itemError) throw itemError;
  if (invoiceError) throw invoiceError;

  return {
    branches: branches ?? [],
    locations: locations ?? [],
    items: items ?? [],
    invoices: (invoices ?? []).map((entry) => ({
      id: entry.id,
      document_number: entry.document_number,
      sales_channel: entry.sales_channel,
      customer_name: takeSingle(entry.customer as Array<{ display_name: string }> | null)?.display_name ?? "",
    })),
  };
});

export async function listFulfillments(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("fulfillments")
    .select("id, tenant_id, sales_document_id, channel, source_branch_id, source_location_id, fulfillment_method, status, assigned_to, scheduled_at, completed_at, notes, created_at, updated_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as FulfillmentRecord[];
}

export async function getFulfillmentById(tenantId: string, fulfillmentId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("fulfillments")
    .select("id, tenant_id, sales_document_id, channel, source_branch_id, source_location_id, fulfillment_method, status, assigned_to, scheduled_at, completed_at, notes, created_at, updated_at")
    .eq("tenant_id", tenantId)
    .eq("id", fulfillmentId)
    .maybeSingle();

  if (error) throw error;
  return (data ?? null) as FulfillmentRecord | null;
}

export async function listReservations(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("inventory_reservations")
    .select("id, tenant_id, item_id, branch_id, location_id, source_document_id, source_document_line_id, source_type, reserved_quantity, fulfilled_quantity, released_quantity, status, expires_at, notes, created_at, updated_at, item:catalog_items(sku, name_translations), branch:branches(name)")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function listTransfers(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("inventory_transfers")
    .select("id, tenant_id, from_branch_id, from_location_id, to_branch_id, to_location_id, status, requested_by, approved_by, shipped_at, received_at, notes, created_at, updated_at, from_branch:branches!inventory_transfers_from_branch_id_fkey(name), to_branch:branches!inventory_transfers_to_branch_id_fkey(name)")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function getTransferById(tenantId: string, transferId: string) {
  const supabase = await createSupabaseServerClient();
  const [{ data: transfer, error: transferError }, { data: lines, error: lineError }] = await Promise.all([
    supabase
      .from("inventory_transfers")
      .select("id, tenant_id, from_branch_id, from_location_id, to_branch_id, to_location_id, status, requested_by, approved_by, shipped_at, received_at, notes, created_at, updated_at")
      .eq("tenant_id", tenantId)
      .eq("id", transferId)
      .maybeSingle(),
    supabase
      .from("inventory_transfer_lines")
      .select("id, tenant_id, transfer_id, item_id, quantity_requested, quantity_sent, quantity_received, notes, created_at, updated_at, item:catalog_items(sku, name_translations)")
      .eq("tenant_id", tenantId)
      .eq("transfer_id", transferId)
      .order("created_at"),
  ]);

  if (transferError) throw transferError;
  if (lineError) throw lineError;

  return {
    transfer: (transfer ?? null) as InventoryTransferRecord | null,
    lines: (lines ?? []) as Array<InventoryTransferLineRecord & { item?: { sku: string; name_translations: Record<string, string> }[] }>,
  };
}

export async function listReturns(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("returns")
    .select("id, tenant_id, source_sales_document_id, source_channel, branch_id, return_method, status, reason_code, created_by, approved_by, notes, created_at, updated_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as ReturnRecord[];
}

export async function getReturnById(tenantId: string, returnId: string) {
  const supabase = await createSupabaseServerClient();
  const [{ data: returnRow, error: returnError }, { data: lines, error: lineError }] = await Promise.all([
    supabase
      .from("returns")
      .select("id, tenant_id, source_sales_document_id, source_channel, branch_id, return_method, status, reason_code, created_by, approved_by, notes, created_at, updated_at")
      .eq("tenant_id", tenantId)
      .eq("id", returnId)
      .maybeSingle(),
    supabase
      .from("return_lines")
      .select("id, tenant_id, return_id, source_sales_document_line_id, item_id, quantity_returned, quantity_restocked, refund_amount, restock_condition, reason_code, created_at, updated_at, item:catalog_items(sku, name_translations)")
      .eq("tenant_id", tenantId)
      .eq("return_id", returnId)
      .order("created_at"),
  ]);

  if (returnError) throw returnError;
  if (lineError) throw lineError;

  return {
    returnRow: (returnRow ?? null) as ReturnRecord | null,
    lines: (lines ?? []) as Array<ReturnLineRecord & { item?: { sku: string; name_translations: Record<string, string> }[] }>,
  };
}

export async function listPromotions(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("promotions")
    .select("id, tenant_id, code, name, channel_scope, priority, exclusivity_mode, starts_at, ends_at, is_active, config, created_at, updated_at")
    .eq("tenant_id", tenantId)
    .order("priority", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []).map((entry) => ({
    ...entry,
    channel_scope: Array.isArray(entry.channel_scope) ? entry.channel_scope : ["ecommerce"],
  })) as PromotionRecord[];
}

export async function listCouponCodes(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("coupon_codes")
    .select("id, tenant_id, promotion_id, code, usage_limit, per_customer_limit, starts_at, ends_at, is_active, created_at, updated_at, promotion:promotions(name)")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function listNotificationTemplates(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("notification_templates")
    .select("id, tenant_id, event_key, locale, channel, subject, body, is_active, created_at, updated_at")
    .or(`tenant_id.eq.${tenantId},tenant_id.is.null`)
    .order("event_key", { ascending: true });

  if (error) throw error;
  return (data ?? []) as NotificationTemplateRecord[];
}

export async function listNotificationDeliveries(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("notification_deliveries")
    .select("id, tenant_id, notification_event_id, channel, recipient, status, provider_reference, error_message, sent_at, created_at, updated_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) throw error;
  return (data ?? []) as NotificationDeliveryRecord[];
}
