import { cache } from "react";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchAllRows, ilikeValue } from "@/lib/postgrest";
import type { BranchSummary } from "@/features/tenant/types";
import type { ItemRecord } from "@/features/catalog/types";
import type {
  InventoryLocationRecord,
  InventoryMovementRecord,
  ReceivablesReportRow,
  SalesReportRow,
  StockOnHandRow,
  TaxReportRow,
} from "@/features/inventory/types";
import { takeSingle } from "@/lib/utils";


export const getInventoryLookups = cache(async function getInventoryLookups(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const [
    { data: branches, error: branchError },
    { data: locations, error: locationError },
    { data: items, error: itemError },
  ] = await Promise.all([
    supabase.from("branches").select("id, code, name, is_default").eq("tenant_id", tenantId).order("name"),
    supabase
      .from("inventory_locations")
      .select("id, tenant_id, branch_id, code, name, description, is_active, is_default, created_by, created_at, updated_at")
      .eq("tenant_id", tenantId)
      .order("name"),
    fetchAllRows((from, to) =>
      supabase
        .from("catalog_items")
        .select("id, tenant_id, sku, barcode, item_type, name_translations, description_translations, category_id, subcategory_id, unit_of_measure, tax_profile_id, base_price, cost_price, track_inventory, allow_negative_stock, reorder_level, is_active, image_path, created_at, updated_at")
        .eq("tenant_id", tenantId)
        .eq("track_inventory", true)
        .eq("is_active", true)
        .order("sku")
        .order("id")
        .range(from, to),
    ).then((data) => ({ data, error: null })),
  ]);

  if (branchError) throw branchError;
  if (locationError) throw locationError;
  if (itemError) throw itemError;

  return {
    branches: (branches ?? []).map((branch) => ({
      id: branch.id,
      code: branch.code,
      name: branch.name,
      isDefault: branch.is_default,
    })) as BranchSummary[],
    locations: (locations ?? []) as InventoryLocationRecord[],
    items: (items ?? []) as ItemRecord[],
  };
});

export async function listInventoryLocations(params: {
  tenantId: string;
  branchId?: string;
  activeState?: string;
  search?: string;
}) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("inventory_locations")
    .select("id, tenant_id, branch_id, code, name, description, is_active, is_default, created_by, created_at, updated_at, branch:branches(name, code)")
    .eq("tenant_id", params.tenantId)
    .order("is_default", { ascending: false })
    .order("name", { ascending: true });

  if (params.branchId) {
    query = query.eq("branch_id", params.branchId);
  }

  if (params.activeState === "active") {
    query = query.eq("is_active", true);
  }

  if (params.activeState === "inactive") {
    query = query.eq("is_active", false);
  }

  if (params.search?.trim()) {
    const term = params.search.trim();
    query = query.or(`code.ilike.${ilikeValue(term)},name.ilike.${ilikeValue(term)},description.ilike.${ilikeValue(term)}`);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? []).map((entry) => ({
    ...(entry as InventoryLocationRecord),
    branch: takeSingle(entry.branch as { name: string; code: string }[] | null),
  })) as Array<InventoryLocationRecord & { branch?: { name: string; code: string } }>;
}

export async function listInventoryAdjustments(params: {
  tenantId: string;
  branchId?: string;
  locationId?: string;
  search?: string;
}) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("inventory_movements")
    .select(
      "id, tenant_id, branch_id, location_id, item_id, movement_type, channel, quantity_delta, unit_snapshot, source_document_type, source_document_id, metadata, created_by, created_at, item:catalog_items(sku, name_translations), branch:branches(name, code), location:inventory_locations(name, code)",
    )
    .eq("tenant_id", params.tenantId)
    .in("movement_type", ["adjustment_in", "adjustment_out"])
    .order("created_at", { ascending: false });

  if (params.branchId) {
    query = query.eq("branch_id", params.branchId);
  }

  if (params.locationId) {
    query = query.eq("location_id", params.locationId);
  }

  if (params.search?.trim()) {
    const term = params.search.trim();
    query = query.or(`metadata->>reason.ilike.${ilikeValue(term)},unit_snapshot.ilike.${ilikeValue(term)}`);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? []).map((entry) => ({
    ...(entry as InventoryMovementRecord),
    item: takeSingle(entry.item as { sku: string; name_translations: Record<string, string> }[] | null),
    branch: takeSingle(entry.branch as { name: string; code: string }[] | null),
    location: takeSingle(entry.location as { name: string; code: string }[] | null),
  })) as Array<
    InventoryMovementRecord & {
      item?: { sku: string; name_translations: Record<string, string> };
      branch?: { name: string; code: string };
      location?: { name: string; code: string };
    }
  >;
}

export async function getStockOnHand(params: {
  tenantId: string;
  branchId?: string;
  search?: string;
}) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_stock_on_hand", {
    p_tenant_id: params.tenantId,
    p_branch_id: params.branchId ?? null,
    p_search: params.search?.trim() || null,
  });

  if (error) throw error;

  return (data ?? []) as StockOnHandRow[];
}

export async function getSalesReport(params: {
  tenantId: string;
  branchId?: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_sales_report", {
    p_tenant_id: params.tenantId,
    p_branch_id: params.branchId ?? null,
    p_date_from: params.dateFrom ?? null,
    p_date_to: params.dateTo ?? null,
  });

  if (error) throw error;

  return (data ?? []) as SalesReportRow[];
}

export async function getReceivablesReport(params: {
  tenantId: string;
  branchId?: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_receivables_report", {
    p_tenant_id: params.tenantId,
    p_branch_id: params.branchId ?? null,
    p_date_from: params.dateFrom ?? null,
    p_date_to: params.dateTo ?? null,
  });

  if (error) throw error;

  return (data ?? []) as ReceivablesReportRow[];
}

export async function getTaxReport(params: {
  tenantId: string;
  branchId?: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_tax_report", {
    p_tenant_id: params.tenantId,
    p_branch_id: params.branchId ?? null,
    p_date_from: params.dateFrom ?? null,
    p_date_to: params.dateTo ?? null,
  });

  if (error) throw error;

  return (data ?? []) as TaxReportRow[];
}
