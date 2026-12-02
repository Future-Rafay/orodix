import { describe, expect, it } from "vitest";

import {
  buildCartPreview,
  buildAvailabilityLabel,
  isPublicationCurrentlyVisible,
  isStorefrontItemPurchasable,
  resolveEcommerceLine,
  resolveStorefrontText,
  summarizeResolvedLines,
} from "@/features/ecommerce/server/engine";
import type { ItemRecord, TaxProfileRecord } from "@/features/catalog/types";

const baseItem: ItemRecord = {
  id: "item-1",
  tenant_id: "tenant-1",
  sku: "SKU-1",
  barcode: null,
  item_type: "product",
  name_translations: {
    en: "Desk Lamp",
    de: "Schreibtischlampe",
  },
  description_translations: {
    en: "Warm light for focused work",
  },
  category_id: "cat-1",
  subcategory_id: "sub-1",
  unit_of_measure: "pc",
  tax_profile_id: "tax-1",
  base_price: 25,
  cost_price: 10,
  track_inventory: true,
  allow_negative_stock: false,
  reorder_level: null,
  is_active: true,
  image_path: null,
  created_at: "2026-04-22T10:00:00Z",
  updated_at: "2026-04-22T10:00:00Z",
};

const baseTaxProfile: TaxProfileRecord = {
  id: "tax-1",
  tenant_id: "tenant-1",
  code: "VAT-STD",
  name: "Standard",
  rate_percent: 8.1,
  mode: "exclusive",
  is_default: true,
  is_active: true,
};

describe("ecommerce publication rules", () => {
  it("treats unpublished publications as not visible", () => {
    expect(
      isPublicationCurrentlyVisible({
        status: "draft",
        is_visible: true,
        available_from: null,
        available_to: null,
      }),
    ).toBe(false);
  });

  it("rejects archived or otherwise unsellable products at checkout time", () => {
    expect(
      isStorefrontItemPurchasable({
        publication: {
          status: "archived",
          is_visible: true,
          available_from: null,
          available_to: null,
        },
        item: {
          is_active: true,
          allow_sales_ecommerce: true,
        },
        inStock: true,
        allowBackorder: false,
      }),
    ).toBe(false);

    expect(
      isStorefrontItemPurchasable({
        publication: {
          status: "published",
          is_visible: true,
          available_from: null,
          available_to: null,
        },
        item: {
          is_active: false,
          allow_sales_ecommerce: true,
        },
        inStock: true,
        allowBackorder: false,
      }),
    ).toBe(false);
  });
});

describe("ecommerce locale fallback", () => {
  it("falls back from storefront translation to shared item translation to default locale content", () => {
    expect(
      resolveStorefrontText({
        storefrontTranslation: {
          title: null,
          short_description: null,
          long_description: null,
          seo_title: null,
          seo_description: null,
          slug: null,
        },
        sharedItemTranslation: {
          title: "Desk Lamp",
          short_description: "Warm light",
          long_description: "Warm light for focused work",
        },
        fallbackItemTranslation: {
          title: "Default Lamp",
          short_description: "Default short",
          long_description: "Default long",
        },
        locale: "fr",
        defaultLocale: "en",
      }),
    ).toMatchObject({
      title: "Desk Lamp",
      shortDescription: "Warm light",
      longDescription: "Warm light for focused work",
      seoTitle: "Desk Lamp",
      seoDescription: "Warm light",
    });

    expect(
      resolveStorefrontText({
        storefrontTranslation: null,
        sharedItemTranslation: {
          title: "",
          short_description: "",
          long_description: "",
        },
        fallbackItemTranslation: {
          title: "Default Lamp",
          short_description: "Default short",
          long_description: "Default long",
        },
        locale: "fr",
        defaultLocale: "en",
      }),
    ).toMatchObject({
      title: "Default Lamp",
      shortDescription: "Default short",
      longDescription: "Default long",
    });
  });
});

describe("ecommerce cart math", () => {
  it("recalculates cart previews correctly after a quantity change", () => {
    expect(
      buildCartPreview({
        unitPrice: 25,
        quantity: 3,
        taxRate: 8.1,
      }),
    ).toEqual({
      quantity: 3,
      unitPrice: 25,
      lineSubtotal: 75,
      lineTaxAmount: 6.08,
      lineTotal: 81.08,
    });
  });

  it("renders locale-aware availability labels", () => {
    expect(buildAvailabilityLabel({ inStock: true, locale: "de" })).toBe("Verfuegbar");
    expect(buildAvailabilityLabel({ inStock: false, allowBackorder: false, locale: "fr" })).toBe("Indisponible");
  });
});

describe("ecommerce order line resolution", () => {
  it("builds ecommerce lines and totals from server-side pricing and tax data", () => {
    const line = resolveEcommerceLine({
      publicationId: "publication-1",
      item: baseItem,
      taxProfile: baseTaxProfile,
      locale: "de",
      defaultLocale: "en",
      quantity: 2,
    });

    expect(line).toMatchObject({
      publicationId: "publication-1",
      itemId: "item-1",
      description: "Schreibtischlampe",
      quantity: 2,
      unitPrice: 25,
      taxRate: 8.1,
      lineSubtotal: 50,
      lineTaxAmount: 4.05,
      lineTotal: 54.05,
    });

    expect(summarizeResolvedLines([line])).toEqual({
      subtotal: 50,
      discount: 0,
      tax: 4.05,
      total: 54.05,
      itemCount: 2,
    });
  });

  it("supports inclusive tax cart previews", () => {
    expect(
      buildCartPreview({
        unitPrice: 10.8,
        quantity: 1,
        taxRate: 8,
        taxMode: "inclusive",
      }),
    ).toEqual({
      quantity: 1,
      unitPrice: 10.8,
      lineSubtotal: 10,
      lineTaxAmount: 0.8,
      lineTotal: 10.8,
    });
  });
});
