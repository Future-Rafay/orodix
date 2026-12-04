"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  addToCartSchema,
  createCheckoutSessionSchema,
  createEcommerceOrderSchema,
  storefrontNavigationSchema,
  storefrontPublicationSchema,
  storefrontSchema,
  storefrontThemeSchema,
  updateCartSchema,
} from "@/features/ecommerce/schemas";
import {
  buildCartPreview,
  isStorefrontItemPurchasable,
  resolveEcommerceLine,
  summarizeResolvedLines,
} from "@/features/ecommerce/server/engine";
import {
  getCheckoutSessionById,
  getOrCreateCart,
  getPublicStorefrontByCode,
  getStorefrontAvailability,
  getStorefrontById,
  hasSellableStock,
} from "@/features/ecommerce/server/repository";
import { logActionError } from "@/features/_shared/server/action-logger";
import { managerRoles, requireTenantRole } from "@/features/_shared/server/tenant-access";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";

function getCartCookieName(storefrontCode: string) {
  return `orodix-cart-${storefrontCode}`;
}

async function getOrCreateCartSessionKey(storefrontCode: string) {
  const cookieStore = await cookies();
  const existing = cookieStore.get(getCartCookieName(storefrontCode))?.value;
  if (existing) {
    return existing;
  }

  const sessionKey = crypto.randomUUID();
  cookieStore.set(getCartCookieName(storefrontCode), sessionKey, {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
  return sessionKey;
}

export async function createStorefrontAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const tenantId = formData.get("tenantId")?.toString();
  const parsed = storefrontSchema.safeParse({
    code: formData.get("code"),
    name: formData.get("name"),
    defaultLocale: formData.get("defaultLocale"),
    currencyCode: formData.get("currencyCode"),
    stockDisplayPolicy: formData.get("stockDisplayPolicy"),
  });

  if (!tenantId || !parsed.success) {
    redirect(buildLocalePath(locale, "/storefronts"));
  }

  await requireTenantRole(tenantId, managerRoles);
  const admin = createSupabaseAdminClient();
  await admin.from("storefronts").insert({
    tenant_id: tenantId,
    code: parsed.data.code,
    name: parsed.data.name,
    default_locale: parsed.data.defaultLocale,
    active_locales: [parsed.data.defaultLocale, "de", "fr"],
    currency_code: parsed.data.currencyCode,
    stock_display_policy: parsed.data.stockDisplayPolicy,
    theme_config: {
      primaryColor: "#14532d",
      secondaryColor: "#f4a261",
      surfaceStyle: "soft",
      typography: "Aptos",
    },
    checkout_config: {
      guestCheckout: true,
      customerAccountMode: "optional",
      stock_policy: "reduce_on_order",
    },
  });

  revalidatePath(buildLocalePath(locale, "/storefronts"));
  redirect(buildLocalePath(locale, "/storefronts"));
}

export async function updateStorefrontThemeAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const storefrontId = formData.get("storefrontId")?.toString();
  const parsed = storefrontThemeSchema.safeParse({
    primaryColor: formData.get("primaryColor"),
    secondaryColor: formData.get("secondaryColor"),
    surfaceStyle: formData.get("surfaceStyle"),
    typography: formData.get("typography"),
  });

  if (!storefrontId || !parsed.success) {
    redirect(buildLocalePath(locale, "/storefronts"));
  }

  const admin = createSupabaseAdminClient();
  const { data: themeStorefront } = await admin.from("storefronts").select("tenant_id").eq("id", storefrontId).maybeSingle();
  if (!themeStorefront) {
    redirect(buildLocalePath(locale, "/storefronts"));
  }
  await requireTenantRole(themeStorefront.tenant_id, managerRoles);
  await admin.from("storefronts").update({ theme_config: parsed.data }).eq("id", storefrontId).eq("tenant_id", themeStorefront.tenant_id);
  revalidatePath(buildLocalePath(locale, `/storefronts/${storefrontId}`));
  revalidatePath(buildLocalePath(locale, `/storefronts/${storefrontId}/theme`));
  redirect(buildLocalePath(locale, `/storefronts/${storefrontId}/theme`));
}

export async function publishStorefrontItemAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const parsed = storefrontPublicationSchema.safeParse({
    storefrontId: formData.get("storefrontId"),
    itemId: formData.get("itemId"),
    status: formData.get("status"),
    seoSlug: formData.get("seoSlug"),
    categorySlug: formData.get("categorySlug"),
    featuredRank: formData.get("featuredRank") ? Number(formData.get("featuredRank")) : null,
  });

  if (!parsed.success) {
    redirect(buildLocalePath(locale, "/storefronts"));
  }

  const storefront = await getStorefrontById(formData.get("tenantId")?.toString() ?? "", parsed.data.storefrontId);
  if (!storefront) {
    redirect(buildLocalePath(locale, "/storefronts"));
  }

  await requireTenantRole(storefront.tenant_id, managerRoles);
  const admin = createSupabaseAdminClient();
  // The item must belong to the same tenant, or one shop could publish another tenant's catalog.
  const { data: ownItem } = await admin
    .from("catalog_items")
    .select("id")
    .eq("id", parsed.data.itemId)
    .eq("tenant_id", storefront.tenant_id)
    .maybeSingle();
  if (!ownItem) {
    redirect(buildLocalePath(locale, `/storefronts/${parsed.data.storefrontId}/products`));
  }

  const { data: existing } = await admin
    .from("storefront_item_publications")
    .select("id")
    .eq("storefront_id", parsed.data.storefrontId)
    .eq("item_id", parsed.data.itemId)
    .maybeSingle();

  if (existing?.id) {
    await admin
      .from("storefront_item_publications")
      .update({
        status: parsed.data.status,
        seo_slug: parsed.data.seoSlug,
        storefront_category_slug: parsed.data.categorySlug || null,
        featured_rank: parsed.data.featuredRank ?? null,
        is_visible: parsed.data.status === "published",
      })
      .eq("id", existing.id);
  } else {
    await admin.from("storefront_item_publications").insert({
      tenant_id: storefront.tenant_id,
      storefront_id: parsed.data.storefrontId,
      item_id: parsed.data.itemId,
      status: parsed.data.status,
      is_visible: parsed.data.status === "published",
      seo_slug: parsed.data.seoSlug,
      storefront_category_slug: parsed.data.categorySlug || null,
      featured_rank: parsed.data.featuredRank ?? null,
    });
  }

  revalidatePath(buildLocalePath(locale, `/storefronts/${parsed.data.storefrontId}/products`));
  redirect(buildLocalePath(locale, `/storefronts/${parsed.data.storefrontId}/products`));
}

export async function saveStorefrontNavigationAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const tenantId = formData.get("tenantId")?.toString();
  const parsed = storefrontNavigationSchema.safeParse({
    storefrontId: formData.get("storefrontId"),
    parentId: formData.get("parentId") || null,
    nodeType: formData.get("nodeType"),
    targetRef: formData.get("targetRef"),
    labelEn: formData.get("labelEn"),
    labelDe: formData.get("labelDe"),
    labelFr: formData.get("labelFr"),
  });

  if (!tenantId || !parsed.success) {
    redirect(buildLocalePath(locale, "/storefronts"));
  }

  await requireTenantRole(tenantId, managerRoles);
  if (!(await getStorefrontById(tenantId, parsed.data.storefrontId))) {
    redirect(buildLocalePath(locale, "/storefronts"));
  }
  const admin = createSupabaseAdminClient();
  const { data: inserted, error } = await admin
    .from("storefront_navigation_nodes")
    .insert({
      tenant_id: tenantId,
      storefront_id: parsed.data.storefrontId,
      parent_id: parsed.data.parentId,
      node_type: parsed.data.nodeType,
      target_ref: parsed.data.targetRef,
      sort_order: 0,
      is_visible: true,
    })
    .select("id")
    .single();

  if (!error && inserted?.id) {
    await admin.from("storefront_navigation_node_translations").insert([
      { node_id: inserted.id, locale: "en", label: parsed.data.labelEn },
      ...(parsed.data.labelDe ? [{ node_id: inserted.id, locale: "de", label: parsed.data.labelDe }] : []),
      ...(parsed.data.labelFr ? [{ node_id: inserted.id, locale: "fr", label: parsed.data.labelFr }] : []),
    ]);
  }

  revalidatePath(buildLocalePath(locale, `/storefronts/${parsed.data.storefrontId}/navigation`));
  redirect(buildLocalePath(locale, `/storefronts/${parsed.data.storefrontId}/navigation`));
}

export async function addToCartAction(formData: FormData) {
  const parsed = addToCartSchema.safeParse({
    storefrontCode: formData.get("storefrontCode"),
    publicationId: formData.get("publicationId"),
    quantity: formData.get("quantity"),
    locale: formData.get("locale"),
  });

  if (!parsed.success) {
    redirect("/");
  }

  const storefront = await getPublicStorefrontByCode(parsed.data.storefrontCode);
  if (!storefront) {
    redirect("/");
  }

  const sessionKey = await getOrCreateCartSessionKey(parsed.data.storefrontCode);
  const cart = await getOrCreateCart({
    storefront,
    sessionKey,
    locale: parsed.data.locale,
  });

  const admin = createSupabaseAdminClient();
  const { data: publication } = await admin
    .from("storefront_item_publications")
    .select(
      "id, storefront_id, status, is_visible, available_from, available_to, item_id, seo_slug, item:catalog_items(id, base_price, tax_profile_id, unit_of_measure, track_inventory, allow_negative_stock, is_active, allow_sales_ecommerce)",
    )
    .eq("id", parsed.data.publicationId)
    .maybeSingle();

  if (!publication) {
    redirect(buildLocalePath(parsed.data.locale, `/store/${parsed.data.storefrontCode}`));
  }

  const item = Array.isArray(publication.item) ? publication.item[0] : publication.item;
  const inStock = hasSellableStock(item, await getStorefrontAvailability(storefront), parsed.data.quantity);

  if (
    publication.storefront_id !== storefront.id ||
    !isStorefrontItemPurchasable({
      publication,
      item,
      inStock,
      allowBackorder: Boolean(item.allow_negative_stock),
    })
  ) {
    redirect(buildLocalePath(parsed.data.locale, `/store/${parsed.data.storefrontCode}`));
  }

  const { data: tax } = await admin
    .from("tax_profiles")
    .select("rate_percent, mode")
    .eq("id", item.tax_profile_id)
    .maybeSingle();

  const preview = buildCartPreview({
    unitPrice: Number(item.base_price),
    quantity: parsed.data.quantity,
    taxRate: Number(tax?.rate_percent ?? 0),
    taxMode: tax?.mode ?? "exclusive",
  });

  const { data: existing } = await admin
    .from("cart_lines")
    .select("id, quantity")
    .eq("cart_id", cart.id)
    .eq("publication_id", parsed.data.publicationId)
    .maybeSingle();

  if (existing?.id) {
    const nextPreview = buildCartPreview({
      unitPrice: preview.unitPrice,
      quantity: Number(existing.quantity) + parsed.data.quantity,
      taxRate: Number(tax?.rate_percent ?? 0),
      taxMode: tax?.mode ?? "exclusive",
    });

    await admin
      .from("cart_lines")
      .update({
        quantity: nextPreview.quantity,
        preview_unit_price: nextPreview.unitPrice,
        preview_tax_amount: nextPreview.lineTaxAmount,
        preview_line_total: nextPreview.lineTotal,
      })
      .eq("id", existing.id);
  } else {
    await admin.from("cart_lines").insert({
      tenant_id: storefront.tenant_id,
      cart_id: cart.id,
      publication_id: parsed.data.publicationId,
      item_id: publication.item_id,
      quantity: preview.quantity,
      preview_unit_price: preview.unitPrice,
      preview_tax_amount: preview.lineTaxAmount,
      preview_line_total: preview.lineTotal,
    });
  }

  revalidatePath(buildLocalePath(parsed.data.locale, `/store/${parsed.data.storefrontCode}/cart`));
  redirect(buildLocalePath(parsed.data.locale, `/store/${parsed.data.storefrontCode}/cart`));
}

export async function updateCartAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const storefrontCode = formData.get("storefrontCode")?.toString() || "";
  const lineIds = formData.getAll("lineId").map((value) => value.toString());
  const quantities = formData.getAll("quantity").map((value) => Number(value));
  const parsed = updateCartSchema.safeParse({
    storefrontCode,
    locale,
    lines: lineIds.map((lineId, index) => ({ lineId, quantity: quantities[index] ?? 0 })),
  });

  if (!parsed.success) {
    redirect(buildLocalePath(locale, `/store/${storefrontCode}/cart`));
  }

  const storefront = await getPublicStorefrontByCode(parsed.data.storefrontCode);
  if (!storefront) {
    redirect(buildLocalePath(locale, `/store/${storefrontCode}/cart`));
  }
  // Only lines in the shopper's own cart (from their cookie) may be changed.
  const cart = await getOrCreateCart({ storefront, sessionKey: await getOrCreateCartSessionKey(parsed.data.storefrontCode), locale });

  const admin = createSupabaseAdminClient();
  // Read every changed line and its tax profile up front (two queries), not two queries per line.
  const keptLineIds = parsed.data.lines.filter((line) => line.quantity > 0).map((line) => line.lineId);
  const { data: existingLines } = keptLineIds.length
    ? await admin
        .from("cart_lines")
        .select("id, preview_unit_price, publication:storefront_item_publications(id, item:catalog_items(tax_profile_id))")
        .eq("cart_id", cart.id)
        .in("id", keptLineIds)
    : { data: [] };
  const taxProfileIdByLine = new Map<string, string | null>();
  for (const existing of existingLines ?? []) {
    const publication = Array.isArray(existing.publication) ? existing.publication[0] : existing.publication;
    const item = Array.isArray(publication?.item) ? publication.item[0] : publication?.item;
    taxProfileIdByLine.set(existing.id, item?.tax_profile_id ?? null);
  }
  const taxProfileIds = [...new Set([...taxProfileIdByLine.values()].filter((id): id is string => Boolean(id)))];
  const { data: taxProfiles } = taxProfileIds.length
    ? await admin.from("tax_profiles").select("id, rate_percent, mode").in("id", taxProfileIds)
    : { data: [] };
  const taxProfileById = new Map((taxProfiles ?? []).map((profile) => [profile.id, profile]));
  const existingById = new Map((existingLines ?? []).map((existing) => [existing.id, existing]));

  for (const line of parsed.data.lines) {
    if (line.quantity <= 0) {
      await admin.from("cart_lines").delete().eq("id", line.lineId).eq("cart_id", cart.id);
    } else {
      const existing = existingById.get(line.lineId);
      if (!existing) continue;

      const taxProfileId = taxProfileIdByLine.get(line.lineId);
      const taxProfile = taxProfileId ? taxProfileById.get(taxProfileId) : undefined;

      const preview = buildCartPreview({
        unitPrice: Number(existing.preview_unit_price ?? 0),
        quantity: line.quantity,
        taxRate: Number(taxProfile?.rate_percent ?? 0),
        taxMode: taxProfile?.mode ?? "exclusive",
      });

      await admin
        .from("cart_lines")
        .update({
          quantity: preview.quantity,
          preview_tax_amount: preview.lineTaxAmount,
          preview_line_total: preview.lineTotal,
        })
        .eq("id", line.lineId)
        .eq("cart_id", cart.id);
    }
  }

  revalidatePath(buildLocalePath(locale, `/store/${parsed.data.storefrontCode}/cart`));
  redirect(buildLocalePath(locale, `/store/${parsed.data.storefrontCode}/cart`));
}

// The shipping fields are optional but always submitted as "": an all-empty address means "same as billing".
function optionalAddress(fields: Record<string, FormDataEntryValue | null>) {
  return Object.values(fields).some((value) => value?.toString().trim()) ? fields : undefined;
}

export async function createCheckoutSessionAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const storefrontCode = formData.get("storefrontCode")?.toString() || "";
  const parsed = createCheckoutSessionSchema.safeParse({
    storefrontCode,
    locale,
    paymentOption: formData.get("paymentOption"),
    customer: {
      fullName: formData.get("fullName"),
      companyName: formData.get("companyName"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      billingAddress: {
        line1: formData.get("billingLine1"),
        line2: formData.get("billingLine2"),
        postalCode: formData.get("billingPostalCode"),
        city: formData.get("billingCity"),
        country: formData.get("billingCountry"),
      },
      shippingAddress: optionalAddress({
        line1: formData.get("shippingLine1"),
        line2: formData.get("shippingLine2"),
        postalCode: formData.get("shippingPostalCode"),
        city: formData.get("shippingCity"),
        country: formData.get("shippingCountry"),
      }),
      orderNote: formData.get("orderNote"),
    },
  });

  if (!parsed.success) {
    redirect(buildLocalePath(locale, `/store/${storefrontCode}/checkout`));
  }

  const storefront = await getPublicStorefrontByCode(parsed.data.storefrontCode);
  if (!storefront) {
    redirect(buildLocalePath(locale, "/"));
  }

  const sessionKey = await getOrCreateCartSessionKey(parsed.data.storefrontCode);
  const cart = await getOrCreateCart({ storefront, sessionKey, locale });
  const admin = createSupabaseAdminClient();
  const { count: cartLineCount, error: cartCountError } = await admin
    .from("cart_lines")
    .select("id", { count: "exact", head: true })
    .eq("cart_id", cart.id);

  if (cartCountError) {
    throw cartCountError;
  }

  if (!cartLineCount) {
    redirect(buildLocalePath(locale, `/store/${storefrontCode}/cart`));
  }

  const { data: checkoutSession } = await admin
    .from("checkout_sessions")
    .insert({
      tenant_id: storefront.tenant_id,
      storefront_id: storefront.id,
      cart_id: cart.id,
      status: "submitted",
      payload: {
        locale,
        paymentOption: parsed.data.paymentOption,
        customer: parsed.data.customer,
      },
    })
    .select("id")
    .single();

  revalidatePath(buildLocalePath(locale, `/store/${storefrontCode}/checkout`));
  redirect(buildLocalePath(locale, `/store/${storefrontCode}/checkout?session=${checkoutSession?.id ?? ""}`));
}

export async function createEcommerceOrderAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const storefrontCode = formData.get("storefrontCode")?.toString() || "";
  const parsed = createEcommerceOrderSchema.safeParse({
    storefrontCode,
    locale,
    checkoutSessionId: formData.get("checkoutSessionId"),
    paymentProvider: formData.get("paymentProvider"),
    providerReference: formData.get("providerReference"),
  });

  if (!parsed.success) {
    redirect(buildLocalePath(locale, `/store/${storefrontCode}/checkout`));
  }

  const storefront = await getPublicStorefrontByCode(parsed.data.storefrontCode);
  const checkoutSession = await getCheckoutSessionById(parsed.data.checkoutSessionId);
  if (!storefront || !checkoutSession || checkoutSession.storefront_id !== storefront.id) {
    redirect(buildLocalePath(locale, `/store/${storefrontCode}/checkout`));
  }

  const admin = createSupabaseAdminClient();
  const { data: cartLines, error: cartLineError } = await admin
    .from("cart_lines")
    .select(
      "publication_id, quantity, publication:storefront_item_publications(id, storefront_id, status, is_visible, available_from, available_to, item_id, item:catalog_items(id, tenant_id, sku, barcode, item_type, name_translations, description_translations, category_id, subcategory_id, unit_of_measure, tax_profile_id, base_price, cost_price, track_inventory, allow_negative_stock, reorder_level, is_active, image_path, allow_sales_ecommerce, created_at, updated_at), tax:catalog_items!inner(tax_profile_id))",
    )
    .eq("cart_id", checkoutSession.cart_id ?? "");

  if (cartLineError || !cartLines || cartLines.length === 0) {
    redirect(buildLocalePath(locale, `/store/${storefrontCode}/cart`));
  }

  const resolvedLines = [] as ReturnType<typeof resolveEcommerceLine>[];
  // Checked again at order time: stock may have sold out since the item went into the cart.
  const available = await getStorefrontAvailability(storefront);
  // Stock is checked against the total per item: the same item can sit on more than one cart line.
  const requestedByItem = new Map<string, number>();
  for (const line of cartLines as Array<Record<string, unknown>>) {
    const publication = Array.isArray(line.publication) ? line.publication[0] : line.publication;
    const item = Array.isArray(publication.item) ? publication.item[0] : publication.item;
    requestedByItem.set(item.id, (requestedByItem.get(item.id) ?? 0) + Number(line.quantity));
  }
  for (const line of cartLines as Array<Record<string, unknown>>) {
    const publication = Array.isArray(line.publication) ? line.publication[0] : line.publication;
    const item = Array.isArray(publication.item) ? publication.item[0] : publication.item;
    const inStock = hasSellableStock(item, available, requestedByItem.get(item.id) ?? Number(line.quantity));

    if (
      !isStorefrontItemPurchasable({
        publication,
        item,
        inStock,
        allowBackorder: Boolean(item.allow_negative_stock),
      })
    ) {
      redirect(buildLocalePath(locale, `/store/${storefrontCode}/cart`));
    }

    const { data: taxProfile } = await admin
      .from("tax_profiles")
      .select("id, tenant_id, code, name, rate_percent, mode, is_default, is_active")
      .eq("id", item.tax_profile_id)
      .maybeSingle();

    // Skipping the line would place an order with fewer items than the shopper saw and paid for.
    if (!taxProfile) {
      redirect(buildLocalePath(locale, `/store/${storefrontCode}/cart`));
    }

    resolvedLines.push(
      resolveEcommerceLine({
        publicationId: publication.id,
        item,
        taxProfile,
        locale,
        defaultLocale: storefront.default_locale,
        quantity: Number(line.quantity),
      }),
    );
  }

  const summary = summarizeResolvedLines(resolvedLines);
  const customerPayload = (checkoutSession.payload.customer ?? {}) as Record<string, unknown>;
  const paymentPayload = {
    provider: parsed.data.paymentProvider,
    // Never trust a payment status from the browser: only a payment provider callback may mark an order paid.
    status: "initiated",
    provider_reference: parsed.data.providerReference || null,
  };

  const { data: invoiceId, error: orderError } = await admin.rpc("create_ecommerce_order", {
    p_tenant_id: storefront.tenant_id,
    p_storefront_id: storefront.id,
    p_checkout_session_id: parsed.data.checkoutSessionId,
    p_actor_id: null,
    p_locale_code: locale,
    p_lines: resolvedLines.map((line, index) => ({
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
    p_customer_payload: {
      full_name: customerPayload.fullName,
      company_name: customerPayload.companyName,
      email: customerPayload.email,
      phone: customerPayload.phone,
      billing_address: customerPayload.billingAddress,
      shipping_address: customerPayload.shippingAddress || customerPayload.billingAddress,
      order_note: customerPayload.orderNote || "",
    },
    p_payment_payload: paymentPayload,
  });

  if (orderError || !invoiceId) {
    logActionError({ action: "createEcommerceOrder", tenantId: storefront.tenant_id, error: orderError?.message ?? "no-order-id" });
    // The database re-checks stock under a lock: if another shopper took the last unit, show the cart again.
    if (orderError?.message === "insufficient-stock") {
      redirect(buildLocalePath(locale, `/store/${storefrontCode}/cart`));
    }
    redirect(buildLocalePath(locale, `/store/${storefrontCode}/checkout`));
  }

  revalidatePath(buildLocalePath(locale, `/store/${storefrontCode}/cart`));
  revalidatePath(buildLocalePath(locale, `/store/${storefrontCode}/checkout`));
  redirect(buildLocalePath(locale, `/store/${storefrontCode}/checkout?order=${invoiceId}`));
}
