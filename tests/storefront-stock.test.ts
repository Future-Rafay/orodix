import { describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const range = vi.fn();
// rpc(...).order().order().range() resolves to one page of rows.
const rpcBuilder = { order: () => rpcBuilder, range };
rpc.mockImplementation(() => rpcBuilder);
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: () => ({ rpc }) }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({}) }));

const { getStorefrontAvailability, hasSellableStock } = await import("@/features/ecommerce/server/repository");
const { isStorefrontItemPurchasable, sumQuantityByItem } = await import("@/features/ecommerce/server/engine");
const { readFileSync } = await import("node:fs");

const publication = { status: "published", is_visible: true, available_from: null, available_to: null } as const;

describe("storefront stock", () => {
  it("sums sellable stock across branches and uses the storefront's default branch when set", async () => {
    range.mockResolvedValueOnce({
      data: [
        { item_id: "a", quantity_available_to_sell: "2" },
        { item_id: "a", quantity_available_to_sell: 1 },
      ],
      error: null,
    });
    const available = await getStorefrontAvailability({ tenant_id: "t", checkout_config: { default_branch_id: "b1" } });
    expect(rpc).toHaveBeenCalledWith("get_available_to_sell", { p_tenant_id: "t", p_branch_id: "b1" });
    expect(available.get("a")).toBe(3);
  });

  it("reads past the 1,000-row page limit so later items are not shown as sold out", async () => {
    const fullPage = Array.from({ length: 1000 }, (_, index) => ({ item_id: `i${index}`, quantity_available_to_sell: 1 }));
    range
      .mockResolvedValueOnce({ data: fullPage, error: null })
      .mockResolvedValueOnce({ data: [{ item_id: "last", quantity_available_to_sell: 5 }], error: null });
    const available = await getStorefrontAvailability({ tenant_id: "t", checkout_config: {} });
    expect(range).toHaveBeenLastCalledWith(1000, 1999);
    expect(available.get("last")).toBe(5);
    expect(available.size).toBe(1001);
  });

  it("blocks a tracked item without enough stock unless backorders are allowed", () => {
    const available = new Map([["a", 2]]);
    const tracked = { id: "a", track_inventory: true, is_active: true };

    expect(hasSellableStock(tracked, available, 2)).toBe(true);
    expect(hasSellableStock(tracked, available, 3)).toBe(false);
    expect(hasSellableStock({ id: "b", track_inventory: true }, available)).toBe(false);
    expect(hasSellableStock({ id: "c", track_inventory: false }, available, 99)).toBe(true);

    const inStock = hasSellableStock(tracked, available, 3);
    expect(isStorefrontItemPurchasable({ publication, item: tracked, inStock, allowBackorder: false })).toBe(false);
    expect(isStorefrontItemPurchasable({ publication, item: tracked, inStock, allowBackorder: true })).toBe(true);
  });

  it("refuses the same item on two cart lines when stock only covers one", () => {
    const requested = sumQuantityByItem([
      { itemId: "a", quantity: 1 },
      { itemId: "a", quantity: 1 },
      { itemId: "b", quantity: 1 },
    ]);
    expect(requested.get("a")).toBe(2);
    expect(hasSellableStock({ id: "a", track_inventory: true }, new Map([["a", 1]]), requested.get("a"))).toBe(false);
  });

  it("checkout re-checks stock per item in the database and sends the shopper to the cart with a message", () => {
    const sql = readFileSync("sql/044_ecommerce_order_stock_check.sql", "utf8");
    expect(sql).toContain("group by 1");
    expect(sql).toContain("raise exception ''insufficient-stock''");
    const action = readFileSync("features/ecommerce/actions.ts", "utf8");
    expect(action).toContain('orderError?.message === "insufficient-stock"');
    expect(action).toContain("/cart?error=unavailable");
  });

  it("locks the ordered items, not just the storefront, and totals only those items", () => {
    const sql = readFileSync("sql/047_ecommerce_order_item_lock.sql", "utf8");
    expect(sql).toContain("order by item.id");
    expect(sql).toContain("for update");
    expect(sql).toContain("and movement.item_id = requested.item_id");
    expect(sql).toContain("and reservation.item_id = requested.item_id");
  });
});
