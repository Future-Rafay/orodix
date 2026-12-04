import { beforeEach, describe, expect, it, vi } from "vitest";

// Rows the fake admin client returns per table. Lists resolve on await; maybeSingle/single return the first row.
let tables: Record<string, unknown[]> = {};

function fakeQuery(table: string) {
  const result = () => ({ data: tables[table] ?? [], error: null });
  const query: Record<string, unknown> = {
    then: (resolve: (value: unknown) => unknown) => resolve(result()),
    maybeSingle: async () => ({ data: (tables[table] ?? [])[0] ?? null, error: null }),
    single: async () => ({ data: (tables[table] ?? [])[0] ?? null, error: null }),
  };
  for (const method of ["select", "eq", "in", "order", "limit", "or", "is", "not"]) query[method] = () => query;
  return query;
}

vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: () => ({ from: fakeQuery }) }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({ from: fakeQuery }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
// The service imports the shared tenant-access check, which is marked server-only.
vi.mock("server-only", () => ({}));

const { buildInvoiceDraftPayload } = await import("@/features/invoices/server/service");

const draft = (line: Record<string, unknown>) => ({
  branchId: "b1",
  customerId: "c1",
  issueDate: "2026-12-03",
  locale: "en" as const,
  currencyCode: "CHF",
  lines: [{ itemId: "i1", description: "Battery", quantity: 1, unitSnapshot: "pc", unitPrice: 0, discountType: "percent" as const, discountValue: 0, taxProfileId: "t1", ...line }],
});

beforeEach(() => {
  tables = {
    customers: [{ id: "c1", display_name: "Ada", preferred_locale: "en", customer_group_id: null, default_discount_percent: 0, default_payment_terms_id: null }],
    tenants: [{ id: "tenant", name: "Shop", slug: "shop", default_locale: "en", default_payment_terms_id: null }],
    branches: [{ id: "b1", code: "MAIN", name: "Main" }],
    catalog_items: [{ id: "i1", base_price: 100, tax_profile_id: "t1", unit_of_measure: "pc", is_active: true, allow_sales_invoice: true, name_translations: { en: "Battery" } }],
    tax_profiles: [{ id: "t1", rate_percent: 8.1, mode: "inclusive", is_active: true }],
  };
});

describe("buildInvoiceDraftPayload", () => {
  it("keeps a price the manager typed instead of replacing it with the list price", async () => {
    const payload = await buildInvoiceDraftPayload("tenant", draft({ unitPrice: 80, manualUnitPrice: true }));
    expect(payload.calculatedLines[0].unitPrice).toBe(80);
    expect(payload.summary.total).toBe(80); // inclusive profile: tax is inside the price, not added on top
  });

  it("uses the list price when the price was not typed", async () => {
    const payload = await buildInvoiceDraftPayload("tenant", draft({ unitPrice: 80 }));
    expect(payload.calculatedLines[0].unitPrice).toBe(100);
  });

  it("issuing a pinned line keeps its saved price after the price list changed, and its original price source", async () => {
    tables.catalog_items = [{ ...tables.catalog_items[0] as object, base_price: 150 }];
    const payload = await buildInvoiceDraftPayload(
      "tenant",
      draft({ unitPrice: 100, manualUnitPrice: true, manualDiscount: true, metadata: { price_source: "base" } }),
    );
    expect(payload.calculatedLines[0].unitPrice).toBe(100);
    expect(payload.calculatedLines[0].metadata).toMatchObject({ price_source: "base" });
  });
});
