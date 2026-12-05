import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { isRestaurantMode } from "@/features/business-behaviors/restaurant-runtime";

describe("Restaurant module v1", () => {
  it("detects restaurant mode from enabled behavior modules", () => {
    expect(isRestaurantMode([])).toBe(false);
    expect(isRestaurantMode(["weighted-items"])).toBe(false);
    expect(isRestaurantMode(["kitchen"])).toBe(true);
    expect(isRestaurantMode(["modifiers"])).toBe(true);
    expect(isRestaurantMode(["tables"])).toBe(true);
  });

  it("adds RLS protected restaurant orders and kitchen ticket placeholders", () => {
    const sql = readFileSync(
      join(process.cwd(), "sql/028_restaurant_module_v1.sql"),
      "utf8",
    );

    expect(sql).toContain("create table if not exists public.restaurant_orders");
    expect(sql).toContain("create table if not exists public.restaurant_kitchen_tickets");
    expect(sql).toContain("alter table public.restaurant_orders enable row level security");
    expect(sql).toContain("tenant_staff_can_manage_restaurant_orders");
    expect(sql).toContain("tenant_staff_can_manage_restaurant_kitchen_tickets");
  });

  it("loads restaurant tables and open orders into POS launch context", () => {
    const repository = readFileSync(
      join(process.cwd(), "features/pos/server/repository.ts"),
      "utf8",
    );
    const types = readFileSync(
      join(process.cwd(), "features/pos/types.ts"),
      "utf8",
    );

    expect(repository).toContain(".from(\"restaurant_halls\")");
    expect(repository).toContain(".from(\"restaurant_tables\")");
    expect(repository).toContain(".from(\"restaurant_orders\")");
    expect(types).toContain("RestaurantHallRecord");
    expect(types).toContain("RestaurantTableRecord");
    expect(types).toContain("activeRestaurantOrders: RestaurantOrderRecord[]");
  });

  it("wires restaurant order context through POS UI and sale actions", () => {
    const register = readFileSync(
      join(process.cwd(), "features/pos/components/pos-register.tsx"),
      "utf8",
    );
    const actions = readFileSync(
      join(process.cwd(), "features/pos/actions/pos-actions.ts"),
      "utf8",
    );
    const schemas = readFileSync(
      join(process.cwd(), "features/pos/schemas.ts"),
      "utf8",
    );

    expect(register).toContain("saveRestaurantOrderAction");
    expect(register).toContain("restaurantServiceMode");
    expect(register).toContain("selectedRestaurantTableId");
    expect(register).toContain("activeRestaurantOrderId");
    expect(register).toContain('ui("openTableOrders")');
    expect(register).toContain("restaurantContext");
    expect(actions).toContain("export async function saveRestaurantOrderAction");
    expect(actions).toContain("createKitchenTicketPlaceholder");
    expect(actions).toContain("restaurant_order_billed");
    expect(schemas).toContain("saveRestaurantOrderSchema");
    expect(schemas).toContain("restaurantContext");
  });
});
