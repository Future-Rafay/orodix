import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ilikeValue } from "@/lib/postgrest";
import type { ItemRecord } from "@/features/catalog/types";
import type { ProductGroupItemRecord, ProductGroupRecord } from "@/features/ecommerce/types";

export async function listProductGroups(params: {
  tenantId: string;
  search?: string;
  activeState?: string;
}) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("product_groups")
    .select("id, tenant_id, code, name, group_type, is_active, created_at, updated_at")
    .eq("tenant_id", params.tenantId)
    .order("name", { ascending: true });

  if (params.activeState === "active") {
    query = query.eq("is_active", true);
  }

  if (params.activeState === "inactive") {
    query = query.eq("is_active", false);
  }

  if (params.search?.trim()) {
    const term = params.search.trim();
    query = query.or(`code.ilike.${ilikeValue(term)},name.ilike.${ilikeValue(term)}`);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return (data ?? []) as ProductGroupRecord[];
}

export async function listProductGroupItems(params: {
  tenantId: string;
  productGroupId?: string;
}) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("product_group_items")
    .select("id, tenant_id, product_group_id, item_id, sort_order, created_at")
    .eq("tenant_id", params.tenantId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (params.productGroupId) {
    query = query.eq("product_group_id", params.productGroupId);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return (data ?? []) as ProductGroupItemRecord[];
}

export async function listProductGroupItemsCatalog(params: {
  tenantId: string;
}) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("catalog_items")
    .select(
      "id, tenant_id, sku, barcode, item_type, name_translations, description_translations, category_id, subcategory_id, unit_of_measure, tax_profile_id, base_price, cost_price, track_inventory, allow_negative_stock, reorder_level, is_active, image_path, created_at, updated_at",
    )
    .eq("tenant_id", params.tenantId)
    .order("sku", { ascending: true });

  if (error) {
    throw error;
  }

  return (data ?? []) as ItemRecord[];
}
