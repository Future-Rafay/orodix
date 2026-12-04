import { cache } from "react";

import { getItemSearchScore } from "@/features/catalog/display";
import type { Locale } from "@/lib/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchAllRows, ilikeValue } from "@/lib/postgrest";
import type { TaxProfileRecord, CatalogCategoryRecord, ItemRecord } from "@/features/catalog/types";
import type { PaymentTermRecord, CustomerGroupRecord } from "@/features/customers/types";

export const CATALOG_ITEM_SELECT =
  "id, tenant_id, sku, barcode, item_type, name_translations, description_translations, category_id, subcategory_id, unit_of_measure, tax_profile_id, base_price, cost_price, track_inventory, allow_negative_stock, reorder_level, is_active, allow_sales_invoice, allow_sales_pos, allow_sales_ecommerce, show_in_pos, is_pos_pinned, is_pos_favorite, is_daily_special, pos_sort_order, requires_weight_prompt, prompt_quantity, prompt_note, is_weighted_item, requires_serial_number, requires_imei, requires_batch_number, requires_expiry_date, requires_kitchen, requires_modifier_selection, has_warranty, warranty_months, age_restricted, minimum_age, preparation_time_minutes, kitchen_station, available_from_time, available_to_time, pos_variant_options, pos_bundle_config, image_path, created_at, updated_at";

function scoreItemMatch(item: ItemRecord, locale: Locale, search: string) {
  return getItemSearchScore(item, locale, search);
}

export const getCatalogLookups = cache(async function getCatalogLookups(tenantId: string) {
  const supabase = await createSupabaseServerClient();

  const [{ data: categories, error: categoryError }, { data: taxProfiles, error: taxError }] =
    await Promise.all([
      supabase
        .from("catalog_categories")
        .select("id, tenant_id, code, parent_id, level, is_active, name_translations, created_at, updated_at")
        .eq("tenant_id", tenantId)
        .eq("is_active", true)
        .order("created_at", { ascending: true }),
      supabase
        .from("tax_profiles")
        .select("id, tenant_id, code, name, rate_percent, mode, is_default, is_active, created_at, updated_at")
        .eq("tenant_id", tenantId)
        .eq("is_active", true)
        .order("is_default", { ascending: false })
        .order("name", { ascending: true }),
    ]);

  if (categoryError) {
    throw categoryError;
  }

  if (taxError) {
    throw taxError;
  }

  return {
    categories: (categories ?? []) as CatalogCategoryRecord[],
    taxProfiles: (taxProfiles ?? []) as TaxProfileRecord[],
  };
});

export const getCustomerLookups = cache(async function getCustomerLookups(tenantId: string) {
  const supabase = await createSupabaseServerClient();

  const [
    { data: paymentTerms, error: paymentError },
    { data: customerGroups, error: groupError },
  ] = await Promise.all([
    supabase
      .from("payment_terms")
      .select("id, tenant_id, name, days_due, description, is_default, is_active, created_at, updated_at")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("is_default", { ascending: false })
      .order("days_due", { ascending: true }),
    supabase
      .from("customer_groups")
      .select("id, tenant_id, name, is_active")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("name", { ascending: true }),
  ]);

  if (paymentError) {
    throw paymentError;
  }

  if (groupError) {
    throw groupError;
  }

  return {
    paymentTerms: (paymentTerms ?? []) as PaymentTermRecord[],
    customerGroups: (customerGroups ?? []) as CustomerGroupRecord[],
  };
});

export async function listCategories(params: string | {
  tenantId: string;
  search?: string;
  activeState?: string;
  level?: string;
}) {
  const tenantId = typeof params === "string" ? params : params.tenantId;
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("catalog_categories")
    .select("id, tenant_id, code, parent_id, level, is_active, name_translations, created_at, updated_at")
    .eq("tenant_id", tenantId)
    .order("level", { ascending: true })
    .order("created_at", { ascending: true });

  if (typeof params !== "string") {
    if (params.activeState === "active") {
      query = query.eq("is_active", true);
    }

    if (params.activeState === "inactive") {
      query = query.eq("is_active", false);
    }

    if (params.level) {
      query = query.eq("level", params.level);
    }
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  const categories = (data ?? []) as CatalogCategoryRecord[];

  if (typeof params === "string" || !params.search?.trim()) {
    return categories;
  }

  const term = params.search.trim().toLocaleLowerCase();
  return categories.filter((category) =>
    [
      category.code,
      category.name_translations.en,
      category.name_translations.de,
      category.name_translations.fr,
    ].some((value) => value?.toLocaleLowerCase().includes(term)),
  );
}

export async function listTaxProfiles(params: {
  tenantId: string;
  search?: string;
  activeState?: string;
}) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("tax_profiles")
    .select("id, tenant_id, code, name, rate_percent, mode, is_default, is_active, created_at, updated_at")
    .eq("tenant_id", params.tenantId)
    .order("is_default", { ascending: false })
    .order("name", { ascending: true });

  if (params.activeState === "active") {
    query = query.eq("is_active", true);
  }

  if (params.activeState === "inactive") {
    query = query.eq("is_active", false);
  }

  if (params.search?.trim()) {
    const term = params.search.trim();
    query = query.or(`name.ilike.${ilikeValue(term)},code.ilike.${ilikeValue(term)}`);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return (data ?? []) as TaxProfileRecord[];
}

export async function getCategoryById(tenantId: string, categoryId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("catalog_categories")
    .select("id, tenant_id, code, parent_id, level, is_active, name_translations, created_at, updated_at")
    .eq("tenant_id", tenantId)
    .eq("id", categoryId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data as CatalogCategoryRecord | null;
}

export async function listItems(params: {
  tenantId: string;
  locale: Locale;
  search?: string;
  categoryId?: string;
  subcategoryId?: string;
  activeState?: string;
  itemType?: string;
  inventory?: string;
  sort?: string;
}) {
  const supabase = await createSupabaseServerClient();
  const buildQuery = () => {
    let query = supabase
      .from("catalog_items")
      .select(CATALOG_ITEM_SELECT)
      .eq("tenant_id", params.tenantId);

    if (params.categoryId) {
      query = query.eq("category_id", params.categoryId);
    }

    if (params.subcategoryId) {
      query = query.eq("subcategory_id", params.subcategoryId);
    }

    if (params.activeState === "active") {
      query = query.eq("is_active", true);
    }

    if (params.activeState === "inactive") {
      query = query.eq("is_active", false);
    }

    if (params.itemType) {
      query = query.eq("item_type", params.itemType);
    }

    if (params.inventory === "tracked") {
      query = query.eq("track_inventory", true);
    }

    if (params.inventory === "untracked") {
      query = query.eq("track_inventory", false);
    }

    if (params.search) {
      const term = params.search.trim();
      const localeKey = params.locale;
      query = query.or(
        `sku.ilike.${ilikeValue(term)},barcode.ilike.${ilikeValue(term)},name_translations->>${localeKey}.ilike.${ilikeValue(term)},name_translations->>en.ilike.${ilikeValue(term)},name_translations->>de.ilike.${ilikeValue(term)},name_translations->>fr.ilike.${ilikeValue(term)}`,
      );
    }

    switch (params.sort) {
      case "name-asc":
        query = query.order(`name_translations->>${params.locale}`, { ascending: true });
        break;
      case "name-desc":
        query = query.order(`name_translations->>${params.locale}`, { ascending: false });
        break;
      case "price-asc":
        query = query.order("base_price", { ascending: true });
        break;
      case "price-desc":
        query = query.order("base_price", { ascending: false });
        break;
      default:
        query = query.order("created_at", { ascending: false });
        break;
    }

    return query.order("id");
  };

  const items = (await fetchAllRows((from, to) => buildQuery().range(from, to))) as ItemRecord[];

  if (!params.search?.trim()) {
    return items;
  }

  return [...items].sort((left, right) => {
    const scoreDelta = scoreItemMatch(left, params.locale, params.search!) - scoreItemMatch(right, params.locale, params.search!);

    if (scoreDelta !== 0) {
      return scoreDelta;
    }

    return left.sku.localeCompare(right.sku);
  });
}

export async function getItemById(tenantId: string, itemId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("catalog_items")
    .select(CATALOG_ITEM_SELECT)
    .eq("tenant_id", tenantId)
    .eq("id", itemId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data as ItemRecord | null;
}

/** Signs many image paths in one storage call; returns path -> signed URL (failed paths are left out). */
export async function getSignedProductImageUrls(paths: Array<string | null>) {
  const unique = [...new Set(paths.filter((path): path is string => Boolean(path)))];
  const urls = new Map<string, string>();
  if (unique.length === 0) return urls;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage.from("product-media").createSignedUrls(unique, 3600);
  if (error) return urls;

  for (const entry of data ?? []) {
    if (entry.path && entry.signedUrl) urls.set(entry.path, entry.signedUrl);
  }
  return urls;
}

export async function getSignedProductImageUrl(path: string | null) {
  if (!path) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage.from("product-media").createSignedUrl(path, 3600);

  if (error) {
    return null;
  }

  return data.signedUrl;
}
