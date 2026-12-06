import { cache } from "react";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Locale } from "@/lib/i18n";
import { fetchAllRows } from "@/lib/postgrest";
import {
  buildAvailabilityLabel,
  getCatalogText,
  resolveStorefrontText,
  summarizeResolvedLines,
  sumQuantityByItem,
} from "@/features/ecommerce/server/engine";
import type {
  CartLineRecord,
  CartRecord,
  CheckoutSessionRecord,
  EcommerceCart,
  EcommerceCartLine,
  EcommerceOrderDetail,
  EcommerceOrderListRow,
  EcommerceOrderMetadataRecord,
  EcommerceResolvedLine,
  StorefrontCatalogCard,
  StorefrontContentTranslationRecord,
  StorefrontNavNode,
  StorefrontProductDetail,
  StorefrontPublicationRecord,
  StorefrontRecord,
} from "@/features/ecommerce/types";
import type { ItemRecord } from "@/features/catalog/types";
import { takeSingle } from "@/lib/utils";

const STOREFRONT_PAGE_LIMITS = [20, 40, 60, 100] as const;
export type StorefrontPageLimit = (typeof STOREFRONT_PAGE_LIMITS)[number];


export function normalizeStorefrontPageLimit(value: number | string | null | undefined): StorefrontPageLimit {
  const numericValue = typeof value === "number" ? value : Number(value);
  return STOREFRONT_PAGE_LIMITS.includes(numericValue as StorefrontPageLimit) ? (numericValue as StorefrontPageLimit) : 20;
}

function normalizeStorefrontPage(value: number | string | null | undefined) {
  const numericValue = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numericValue) && numericValue > 0 ? Math.floor(numericValue) : 1;
}

function compareByFeatured(left: StorefrontCatalogCard, right: StorefrontCatalogCard) {
  const leftFeatured = left.featuredRank ?? Number.MAX_SAFE_INTEGER;
  const rightFeatured = right.featuredRank ?? Number.MAX_SAFE_INTEGER;
  if (leftFeatured !== rightFeatured) {
    return leftFeatured - rightFeatured;
  }

  if (left.sortOrder !== right.sortOrder) {
    return left.sortOrder - right.sortOrder;
  }

  return left.title.localeCompare(right.title) || left.publicationId.localeCompare(right.publicationId);
}

function compareByTitle(left: StorefrontCatalogCard, right: StorefrontCatalogCard) {
  return left.title.localeCompare(right.title) || compareByFeatured(left, right);
}

function compareByPrice(direction: "asc" | "desc") {
  return (left: StorefrontCatalogCard, right: StorefrontCatalogCard) => {
    const priceDelta = direction === "asc" ? left.price - right.price : right.price - left.price;
    return priceDelta || compareByFeatured(left, right);
  };
}

async function loadStorefrontContentTranslations(publicationIds: string[]) {
  if (publicationIds.length === 0) {
    return [];
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("storefront_item_content_translations")
    .select(
      "id, publication_id, locale, title, short_description, long_description, seo_title, seo_description, slug, hero_image_path, badge_label, created_at, updated_at",
    )
    .in("publication_id", publicationIds);

  if (error) {
    throw error;
  }

  return (data ?? []) as StorefrontContentTranslationRecord[];
}

export const listStorefronts = cache(async function listStorefronts(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("storefronts")
    .select(
      "id, tenant_id, code, name, default_locale, active_locales, currency_code, is_active, theme_config, checkout_config, seo_defaults, legal_config, stock_display_policy, created_at, updated_at",
    )
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: true });

  if (error) {
    throw error;
  }

  return (data ?? []).map((entry) => ({
    ...entry,
    active_locales: Array.isArray(entry.active_locales) ? entry.active_locales : ["en"],
  })) as StorefrontRecord[];
});

export async function getStorefrontById(tenantId: string, storefrontId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("storefronts")
    .select(
      "id, tenant_id, code, name, default_locale, active_locales, currency_code, is_active, theme_config, checkout_config, seo_defaults, legal_config, stock_display_policy, created_at, updated_at",
    )
    .eq("tenant_id", tenantId)
    .eq("id", storefrontId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  return {
    ...data,
    active_locales: Array.isArray(data.active_locales) ? data.active_locales : ["en"],
  } as StorefrontRecord;
}

export async function getPublicStorefrontByCode(storefrontCode: string) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("storefronts")
    .select(
      "id, tenant_id, code, name, default_locale, active_locales, currency_code, is_active, theme_config, checkout_config, seo_defaults, legal_config, stock_display_policy, created_at, updated_at",
    )
    .eq("code", storefrontCode)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  return {
    ...data,
    active_locales: Array.isArray(data.active_locales) ? data.active_locales : ["en"],
  } as StorefrontRecord;
}

export async function listStorefrontPublications(tenantId: string, storefrontId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("storefront_item_publications")
    .select(
      "id, tenant_id, storefront_id, item_id, status, is_visible, available_from, available_to, featured_rank, storefront_category_slug, seo_slug, sort_order, metadata, created_at, updated_at, item:catalog_items(id, sku, name_translations, base_price, is_active, allow_sales_ecommerce)",
    )
    .eq("tenant_id", tenantId)
    .eq("storefront_id", storefrontId)
    .order("sort_order");

  if (error) {
    throw error;
  }

  return (data ?? []).map((entry) => ({
    ...(entry as StorefrontPublicationRecord),
    item: takeSingle(
      entry.item as Array<
        Pick<ItemRecord, "id" | "sku" | "name_translations" | "base_price" | "is_active"> & {
          allow_sales_ecommerce?: boolean;
        }
      > | null,
    ),
  }));
}

export async function listStorefrontNavigation(tenantId: string, storefrontId: string) {
  const supabase = await createSupabaseServerClient();
  const [{ data: nodes, error: nodeError }, { data: translations, error: translationError }] = await Promise.all([
    supabase
      .from("storefront_navigation_nodes")
      .select("id, tenant_id, storefront_id, parent_id, node_type, target_ref, sort_order, is_visible, metadata, created_at, updated_at")
      .eq("tenant_id", tenantId)
      .eq("storefront_id", storefrontId)
      .order("sort_order"),
    supabase
      .from("storefront_navigation_node_translations")
      .select("id, node_id, locale, label, created_at, updated_at")
      .in(
        "node_id",
        (
          await supabase
            .from("storefront_navigation_nodes")
            .select("id")
            .eq("tenant_id", tenantId)
            .eq("storefront_id", storefrontId)
        ).data?.map((entry) => entry.id) ?? [],
      ),
  ]);

  if (nodeError) {
    throw nodeError;
  }

  if (translationError) {
    throw translationError;
  }

  return {
    nodes: nodes ?? [],
    translations: translations ?? [],
  };
}

export async function listStorefrontNavPublic(storefrontCode: string, locale: Locale) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("public_storefront_navigation")
    .select("id, parent_id, node_type, target_ref, sort_order, locale, label")
    .eq("storefront_code", storefrontCode)
    .in("locale", [locale, "en"])
    .order("sort_order");

  if (error) {
    throw error;
  }

  const byId = new Map<string, StorefrontNavNode>();
  for (const row of data ?? []) {
    const existing = byId.get(row.id);
    if (!existing || row.locale === locale) {
      byId.set(row.id, {
        id: row.id,
        parentId: row.parent_id,
        type: row.node_type,
        targetRef: row.target_ref,
        sortOrder: row.sort_order,
        label: row.label,
      });
    }
  }

  return [...byId.values()].sort((left, right) => left.sortOrder - right.sortOrder);
}

/** Stock that can still be sold (on hand minus reservations) per item, for the storefront's default branch or all branches. */
// shortcut: recomputes the whole tenant's stock per request; move to a per-item query once tenants have thousands of stock items.
export async function getStorefrontAvailability(storefront: Pick<StorefrontRecord, "tenant_id" | "checkout_config">) {
  const branchId = typeof storefront.checkout_config?.default_branch_id === "string" ? storefront.checkout_config.default_branch_id : null;
  const admin = createSupabaseAdminClient();
  // A set-returning RPC is capped at 1,000 rows too: read every page so items past it don't look sold out.
  const rows = await fetchAllRows<{ item_id: string; quantity_available_to_sell: number | string }>((from, to) =>
    admin
      .rpc("get_available_to_sell", { p_tenant_id: storefront.tenant_id, p_branch_id: branchId })
      .order("item_id")
      .order("branch_id")
      .range(from, to),
  );
  const available = new Map<string, number>();
  for (const row of rows) {
    available.set(row.item_id, (available.get(row.item_id) ?? 0) + Number(row.quantity_available_to_sell));
  }
  return available;
}

/** Untracked items are always in stock; tracked items need enough sellable stock for the quantity. */
export function hasSellableStock(item: { id: string; track_inventory: boolean }, available: Map<string, number>, quantity = 1) {
  return !item.track_inventory || (available.get(item.id) ?? 0) >= quantity;
}

export async function getStorefrontCatalog(params: {
  storefrontCode: string;
  locale: Locale;
  search?: string;
  sort?: string;
  categorySlug?: string;
  inStockOnly?: boolean;
  page?: number | string;
  limit?: number | string;
}) {
  const storefront = await getPublicStorefrontByCode(params.storefrontCode);
  if (!storefront) {
    return null;
  }

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("public_storefront_catalog")
    .select(
      "storefront_id, storefront_code, storefront_name, default_locale, active_locales, currency_code, stock_display_policy, publication_id, item_id, seo_slug, featured_rank, sort_order, publication_metadata, storefront_category_slug, sku, barcode, item_type, base_price, track_inventory, allow_negative_stock, image_path, name_translations, description_translations, allow_sales_ecommerce, category_name_translations, subcategory_name_translations, tax_rate_percent",
    )
    .eq("storefront_code", params.storefrontCode);

  if (params.categorySlug) {
    query = query.eq("storefront_category_slug", params.categorySlug);
  }

  const { data, error } = await query;
  if (error) {
    throw error;
  }

  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const translationRows = await loadStorefrontContentTranslations(rows.map((row) => String(row.publication_id)));
  const translationsByPublication = new Map<string, StorefrontContentTranslationRecord[]>();
  for (const row of translationRows) {
    const existing = translationsByPublication.get(row.publication_id) ?? [];
    existing.push(row);
    translationsByPublication.set(row.publication_id, existing);
  }

  const available = await getStorefrontAvailability(storefront);
  let cards = rows.map((row) => {
    const publicationId = String(row.publication_id);
    const item = {
      id: String(row.item_id),
      tenant_id: storefront.tenant_id,
      sku: String(row.sku),
      barcode: row.barcode ? String(row.barcode) : null,
      item_type: row.item_type as ItemRecord["item_type"],
      name_translations: row.name_translations as ItemRecord["name_translations"],
      description_translations: (row.description_translations ?? null) as ItemRecord["description_translations"],
      category_id: "",
      subcategory_id: "",
      unit_of_measure: "pc",
      tax_profile_id: "",
      base_price: Number(row.base_price),
      cost_price: null,
      track_inventory: Boolean(row.track_inventory),
      allow_negative_stock: Boolean(row.allow_negative_stock),
      reorder_level: null,
      is_active: true,
      image_path: row.image_path ? String(row.image_path) : null,
      created_at: "",
      updated_at: "",
    } satisfies ItemRecord;

    const itemText = getCatalogText(item, params.locale, storefront.default_locale);
    const localeTranslation = (translationsByPublication.get(publicationId) ?? []).find((entry) => entry.locale === params.locale);
    const defaultTranslation = (translationsByPublication.get(publicationId) ?? []).find(
      (entry) => entry.locale === storefront.default_locale,
    );
    const resolved = resolveStorefrontText({
      storefrontTranslation: localeTranslation ?? defaultTranslation ?? null,
      sharedItemTranslation: {
        title: itemText.title,
        short_description: itemText.shortDescription,
        long_description: itemText.shortDescription,
      },
      fallbackItemTranslation: {
        title: itemText.fallbackTitle,
        short_description: itemText.fallbackDescription,
        long_description: itemText.fallbackDescription,
      },
      locale: params.locale,
      defaultLocale: storefront.default_locale,
    });

    const inStock = hasSellableStock(item, available);

    return {
      publicationId,
      storefrontId: storefront.id,
      storefrontCode: storefront.code,
      itemId: item.id,
      slug: resolved.slug || String(row.seo_slug),
      title: resolved.title || item.sku,
      shortDescription: resolved.shortDescription,
      price: Number(row.base_price),
      currencyCode: storefront.currency_code,
      sku: item.sku,
      imagePath: resolved.heroImagePath ?? item.image_path,
      badge: resolved.badgeLabel,
      categoryLabel:
        ((row.category_name_translations as Record<string, string> | null)?.[params.locale] ??
          (row.category_name_translations as Record<string, string> | null)?.[storefront.default_locale] ??
          "") || "",
      categorySlug: row.storefront_category_slug ? String(row.storefront_category_slug) : null,
      availabilityLabel: buildAvailabilityLabel({ inStock, allowBackorder: item.allow_negative_stock, locale: params.locale }),
      isInStock: inStock,
      itemType: item.item_type,
      featuredRank: row.featured_rank === null || row.featured_rank === undefined ? null : Number(row.featured_rank),
      sortOrder: Number(row.sort_order ?? 0),
    } satisfies StorefrontCatalogCard;
  });

  if (params.search?.trim()) {
    const term = params.search.trim().toLowerCase();
    cards = cards.filter(
      (card) =>
        card.title.toLowerCase().includes(term) ||
        card.sku.toLowerCase().includes(term) ||
        card.shortDescription.toLowerCase().includes(term),
    );
  }

  if (params.inStockOnly) {
    cards = cards.filter((card) => card.isInStock);
  }

  switch (params.sort) {
    case "price_low_high":
    case "price-asc":
      cards.sort(compareByPrice("asc"));
      break;
    case "price_high_low":
    case "price-desc":
      cards.sort(compareByPrice("desc"));
      break;
    case "newest":
    case "featured":
      cards.sort(compareByFeatured);
      break;
    default:
      cards.sort(compareByTitle);
      break;
  }

  const total = cards.length;
  const limit = normalizeStorefrontPageLimit(params.limit);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(normalizeStorefrontPage(params.page), totalPages);
  const offset = (page - 1) * limit;

  return {
    storefront,
    cards: cards.slice(offset, offset + limit),
    total,
    page,
    limit,
    totalPages,
    hasMore: page < totalPages,
  };
}

/**
 * Public image URLs for published storefront products. Product media sits in the private
 * `product-media` bucket, so anonymous shoppers get short-lived signed URLs (one storage call).
 * Only paths inside the storefront's own tenant folder are signed; full URLs and site paths pass
 * through. Returns path -> URL; refused or failed paths are left out.
 */
export async function getStorefrontImageUrls(paths: Array<string | null | undefined>, tenantId: string) {
  const urls = new Map<string, string>();
  const toSign: string[] = [];
  for (const path of new Set(paths)) {
    if (!path) continue;
    if (/^https?:\/\//.test(path) || path.startsWith("/")) urls.set(path, path);
    else if (path.startsWith(`${tenantId}/`) && !path.includes("..")) toSign.push(path);
  }
  if (toSign.length === 0) return urls;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage.from("product-media").createSignedUrls(toSign, 3600);
  if (error) return urls;
  for (const entry of data ?? []) {
    if (entry.path && entry.signedUrl) urls.set(entry.path, entry.signedUrl);
  }
  return urls;
}

export async function getStorefrontImageUrl(path: string | null | undefined, tenantId: string) {
  if (!path) return null;
  return (await getStorefrontImageUrls([path], tenantId)).get(path) ?? null;
}

export async function getStorefrontProduct(params: { storefrontCode: string; locale: Locale; slug: string }) {
  const catalog = await getStorefrontCatalog({
    storefrontCode: params.storefrontCode,
    locale: params.locale,
  });

  if (!catalog) {
    return null;
  }

  const card = catalog.cards.find((entry) => entry.slug === params.slug);
  if (!card) {
    return null;
  }

  const admin = createSupabaseAdminClient();
  const { data: publication, error: publicationError } = await admin
    .from("storefront_item_publications")
    .select(
      "id, tenant_id, storefront_id, item_id, status, is_visible, available_from, available_to, featured_rank, storefront_category_slug, seo_slug, sort_order, metadata, created_at, updated_at, item:catalog_items(id, tenant_id, sku, barcode, item_type, name_translations, description_translations, category_id, subcategory_id, unit_of_measure, tax_profile_id, base_price, cost_price, track_inventory, allow_negative_stock, reorder_level, is_active, image_path, created_at, updated_at, tax:tax_profiles(id, rate_percent)), storefront:storefronts(id, tenant_id, code, name, default_locale, active_locales, currency_code, is_active, theme_config, checkout_config, seo_defaults, legal_config, stock_display_policy, created_at, updated_at)",
    )
    .eq("id", card.publicationId)
    .maybeSingle();

  if (publicationError) {
    throw publicationError;
  }

  if (!publication) {
    return null;
  }

  // The tax profile hangs off the catalog item, not the publication.
  const item = takeSingle(publication.item as Array<ItemRecord & { tax: { id: string; rate_percent: number } | Array<{ id: string; rate_percent: number }> | null }> | null);
  const storefront = takeSingle(publication.storefront as StorefrontRecord[] | null);
  const tax = takeSingle(item?.tax ?? null);
  if (!item || !storefront) {
    return null;
  }

  const translations = await loadStorefrontContentTranslations([card.publicationId]);
  const localeTranslation = translations.find((entry) => entry.locale === params.locale);
  const defaultTranslation = translations.find((entry) => entry.locale === storefront.default_locale);
  const itemText = getCatalogText(item, params.locale, storefront.default_locale);
  const resolved = resolveStorefrontText({
    storefrontTranslation: localeTranslation ?? defaultTranslation ?? null,
    sharedItemTranslation: {
      title: itemText.title,
      short_description: itemText.shortDescription,
      long_description: itemText.shortDescription,
    },
    fallbackItemTranslation: {
      title: itemText.fallbackTitle,
      short_description: itemText.fallbackDescription,
      long_description: itemText.fallbackDescription,
    },
    locale: params.locale,
    defaultLocale: storefront.default_locale,
  });

  return {
    publicationId: card.publicationId,
    storefront,
    item,
    slug: card.slug,
    title: resolved.title,
    shortDescription: resolved.shortDescription,
    longDescription: resolved.longDescription,
    seoTitle: resolved.seoTitle,
    seoDescription: resolved.seoDescription,
    badge: resolved.badgeLabel,
    heroImagePath: resolved.heroImagePath ?? item.image_path,
    price: Number(item.base_price),
    taxRate: Number(tax?.rate_percent ?? 0),
    currencyCode: storefront.currency_code,
    isInStock: card.isInStock,
    availabilityLabel: card.availabilityLabel,
    categoryLabel: card.categoryLabel,
    categorySlug: card.categorySlug,
  } satisfies StorefrontProductDetail;
}

export async function getOrCreateCart(params: {
  storefront: StorefrontRecord;
  sessionKey: string;
  locale: Locale;
}) {
  const admin = createSupabaseAdminClient();
  const { data: existing, error: existingError } = await admin
    .from("carts")
    .select("id, tenant_id, storefront_id, session_key, customer_id, locale_code, currency_code, status, expires_at, created_at, updated_at")
    .eq("tenant_id", params.storefront.tenant_id)
    .eq("storefront_id", params.storefront.id)
    .eq("session_key", params.sessionKey)
    .eq("status", "active")
    .maybeSingle();

  if (existingError) {
    throw existingError;
  }

  if (existing) {
    return existing as CartRecord;
  }

  const { data, error } = await admin
    .from("carts")
    .insert({
      tenant_id: params.storefront.tenant_id,
      storefront_id: params.storefront.id,
      session_key: params.sessionKey,
      locale_code: params.locale,
      currency_code: params.storefront.currency_code,
      status: "active",
    })
    .select(
      "id, tenant_id, storefront_id, session_key, customer_id, locale_code, currency_code, status, expires_at, created_at, updated_at",
    )
    .single();

  if (error) {
    throw error;
  }

  return data as CartRecord;
}

export async function getCartSummary(params: { storefrontCode: string; sessionKey: string; locale: Locale }) {
  const storefront = await getPublicStorefrontByCode(params.storefrontCode);
  if (!storefront) {
    return null;
  }

  const cart = await getOrCreateCart({ storefront, sessionKey: params.sessionKey, locale: params.locale });
  const available = await getStorefrontAvailability(storefront);
  const admin = createSupabaseAdminClient();
  const { data: lines, error: lineError } = await admin
    .from("cart_lines")
    .select(
      "id, tenant_id, cart_id, publication_id, item_id, quantity, preview_unit_price, preview_tax_amount, preview_line_total, metadata, created_at, updated_at",
    )
    .eq("cart_id", cart.id)
    .order("created_at");

  if (lineError) {
    throw lineError;
  }

  const cartLines = (lines ?? []) as CartLineRecord[];
  if (cartLines.length === 0) {
    return {
      cartId: cart.id,
      storefront,
      localeCode: params.locale,
      sessionKey: params.sessionKey,
      lines: [],
      subtotal: 0,
      tax: 0,
      total: 0,
      itemCount: 0,
    } satisfies EcommerceCart;
  }

  const publicationIds = cartLines.map((line) => line.publication_id);
  const translationRows = await loadStorefrontContentTranslations(publicationIds);
  const translationsByPublication = new Map<string, StorefrontContentTranslationRecord[]>();
  for (const row of translationRows) {
    const existing = translationsByPublication.get(row.publication_id) ?? [];
    existing.push(row);
    translationsByPublication.set(row.publication_id, existing);
  }

  const { data: publications, error: publicationError } = await admin
    .from("storefront_item_publications")
    .select(
      "id, tenant_id, storefront_id, item_id, status, is_visible, available_from, available_to, featured_rank, storefront_category_slug, seo_slug, sort_order, metadata, created_at, updated_at, item:catalog_items(id, tenant_id, sku, barcode, item_type, name_translations, description_translations, category_id, subcategory_id, unit_of_measure, tax_profile_id, base_price, cost_price, track_inventory, allow_negative_stock, reorder_level, is_active, image_path, created_at, updated_at)",
    )
    .in("id", publicationIds);

  if (publicationError) {
    throw publicationError;
  }

  const byPublicationId = new Map<string, { publication: StorefrontPublicationRecord; item: ItemRecord }>();
  for (const row of publications ?? []) {
    const item = takeSingle(row.item as ItemRecord[] | null);
    if (item) {
      byPublicationId.set(row.id, { publication: row as StorefrontPublicationRecord, item });
    }
  }

  // Same total per item as checkout, so the labels agree with the checkout error.
  const requestedByItem = sumQuantityByItem(cartLines.map((line) => ({ itemId: line.item_id, quantity: Number(line.quantity) })));
  const resolvedLines: EcommerceCartLine[] = cartLines.map((line) => {
    const entity = byPublicationId.get(line.publication_id);
    const inStock = entity ? hasSellableStock(entity.item, available, requestedByItem.get(line.item_id)) : true;
    const publicationTranslations = translationsByPublication.get(line.publication_id) ?? [];
    const localeTranslation = publicationTranslations.find((entry) => entry.locale === params.locale);
    const defaultTranslation = publicationTranslations.find((entry) => entry.locale === storefront.default_locale);
    const itemText = entity ? getCatalogText(entity.item, params.locale, storefront.default_locale) : null;
    const resolved = resolveStorefrontText({
      storefrontTranslation: localeTranslation ?? defaultTranslation ?? null,
      sharedItemTranslation: {
        title: itemText?.title,
        short_description: itemText?.shortDescription,
        long_description: itemText?.shortDescription,
      },
      fallbackItemTranslation: {
        title: itemText?.fallbackTitle,
        short_description: itemText?.fallbackDescription,
        long_description: itemText?.fallbackDescription,
      },
      locale: params.locale,
      defaultLocale: storefront.default_locale,
    });

    return {
      lineId: line.id,
      publicationId: line.publication_id,
      itemId: line.item_id,
      slug: resolved.slug || entity?.publication.seo_slug || "",
      title: resolved.title || entity?.item.sku || "",
      sku: entity?.item.sku || "",
      quantity: Number(line.quantity),
      unitPrice: Number(line.preview_unit_price ?? entity?.item.base_price ?? 0),
      taxAmount: Number(line.preview_tax_amount ?? 0),
      lineTotal: Number(line.preview_line_total ?? 0),
      currencyCode: storefront.currency_code,
      imagePath: resolved.heroImagePath ?? entity?.item.image_path ?? null,
      availabilityLabel: buildAvailabilityLabel({
        inStock,
        allowBackorder: entity?.item.allow_negative_stock,
        locale: params.locale,
      }),
      isInStock: inStock,
    };
  });

  const subtotal = resolvedLines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const tax = resolvedLines.reduce((sum, line) => sum + line.taxAmount, 0);
  const total = resolvedLines.reduce((sum, line) => sum + line.lineTotal, 0);

  return {
    cartId: cart.id,
    storefront,
    localeCode: params.locale,
    sessionKey: params.sessionKey,
    lines: resolvedLines,
    subtotal: Number(subtotal.toFixed(2)),
    tax: Number(tax.toFixed(2)),
    total: Number(total.toFixed(2)),
    itemCount: resolvedLines.reduce((sum, line) => sum + line.quantity, 0),
  } satisfies EcommerceCart;
}

export async function getCheckoutSessionById(checkoutSessionId: string) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("checkout_sessions")
    .select("id, tenant_id, storefront_id, cart_id, status, payload, created_at, updated_at")
    .eq("id", checkoutSessionId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return (data ?? null) as CheckoutSessionRecord | null;
}

export async function listEcommerceOrders(params: { tenantId: string; storefrontId?: string }) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("invoices")
    .select(
      "id, document_number, status, total_amount, created_at, customer:customers(display_name, email), storefront:storefronts(name), metadata:ecommerce_order_metadata(fulfillment_status, customer_email)",
    )
    .eq("tenant_id", params.tenantId)
    .eq("sales_channel", "ecommerce")
    .order("created_at", { ascending: false });

  if (params.storefrontId) {
    query = query.eq("source_storefront_id", params.storefrontId);
  }

  const { data, error } = await query;
  if (error) {
    throw error;
  }

  return (data ?? []).map((row) => ({
    invoiceId: row.id,
    documentNumber: row.document_number,
    storefrontName: takeSingle(row.storefront as Array<{ name: string }> | null)?.name ?? "",
    customerName: takeSingle(row.customer as Array<{ display_name: string; email: string }> | null)?.display_name ?? "",
    customerEmail:
      takeSingle(row.customer as Array<{ display_name: string; email: string }> | null)?.email ??
      takeSingle(row.metadata as Array<{ customer_email: string | null }> | null)?.customer_email ??
      "",
    status: row.status,
    fulfillmentStatus: takeSingle(row.metadata as Array<{ fulfillment_status: string }> | null)?.fulfillment_status ?? "unfulfilled",
    totalAmount: Number(row.total_amount),
    createdAt: row.created_at,
  })) as EcommerceOrderListRow[];
}

export async function getEcommerceOrderDetail(tenantId: string, orderId: string) {
  const supabase = await createSupabaseServerClient();
  const [{ data: invoice, error: invoiceError }, { data: lines, error: lineError }, { data: metadata, error: metadataError }] =
    await Promise.all([
      supabase
        .from("invoices")
        .select(
          "id, document_number, status, sales_channel, created_at, total_amount, currency_code, customer:customers(id, tenant_id, customer_code, display_name, legal_name, email, phone, tax_number, customer_group_id, default_payment_terms_id, default_discount_percent, reminder_fee_override, reminders_disabled, preferred_locale, billing_address, shipping_address, is_active, created_at, updated_at)",
        )
        .eq("tenant_id", tenantId)
        .eq("id", orderId)
        .eq("sales_channel", "ecommerce")
        .maybeSingle(),
      supabase
        .from("invoice_lines")
        .select("id, description, quantity, unit_price, line_tax_amount, line_total, line_snapshot")
        .eq("tenant_id", tenantId)
        .eq("invoice_id", orderId)
        .order("line_no"),
      supabase
        .from("ecommerce_order_metadata")
        .select(
          "id, tenant_id, sales_document_id, storefront_id, checkout_session_id, fulfillment_status, customer_email, shipping_payload, billing_payload, payload, created_at, updated_at",
        )
        .eq("tenant_id", tenantId)
        .eq("sales_document_id", orderId)
        .maybeSingle(),
    ]);

  if (invoiceError) {
    throw invoiceError;
  }
  if (lineError) {
    throw lineError;
  }
  if (metadataError) {
    throw metadataError;
  }

  if (!invoice) {
    return null;
  }

  return {
    invoiceId: invoice.id,
    documentNumber: invoice.document_number,
    status: invoice.status,
    salesChannel: invoice.sales_channel,
    createdAt: invoice.created_at,
    totalAmount: Number(invoice.total_amount),
    currencyCode: invoice.currency_code,
    customer: takeSingle(invoice.customer as EcommerceOrderDetail["customer"][] | null) ?? null,
    metadata: (metadata ?? null) as EcommerceOrderMetadataRecord | null,
    lines: (lines ?? []).map((line) => ({
      ...line,
      quantity: Number(line.quantity),
      unit_price: Number(line.unit_price),
      line_tax_amount: Number(line.line_tax_amount),
      line_total: Number(line.line_total),
      line_snapshot: (line.line_snapshot ?? null) as Record<string, unknown> | null,
    })),
  } satisfies EcommerceOrderDetail;
}

export async function buildResolvedOrderPayload(params: {
  storefront: StorefrontRecord;
  locale: Locale;
  resolvedLines: EcommerceResolvedLine[];
  customerPayload: Record<string, unknown>;
  checkoutSessionId: string;
  paymentPayload: Record<string, unknown>;
}) {
  const summary = summarizeResolvedLines(params.resolvedLines);

  return {
    p_tenant_id: params.storefront.tenant_id,
    p_storefront_id: params.storefront.id,
    p_checkout_session_id: params.checkoutSessionId,
    p_actor_id: null,
    p_locale_code: params.locale,
    p_lines: params.resolvedLines.map((line, index) => ({
      publication_id: line.publicationId,
      item_id: line.itemId,
      sort_order: index,
      description: line.description,
      quantity: line.quantity,
      unit_snapshot: line.unitSnapshot,
      unit_price: line.unitPrice,
      discount_type: line.discountType,
      discount_value: line.discountValue,
      tax_profile_id: line.taxProfileId,
      tax_rate: line.taxRate,
      line_subtotal: line.lineSubtotal,
      line_discount_amount: line.lineDiscountAmount,
      line_tax_amount: line.lineTaxAmount,
      line_total: line.lineTotal,
      metadata: line.metadata,
    })),
    p_totals: summary,
    p_customer_payload: params.customerPayload,
    p_payment_payload: params.paymentPayload,
  };
}
