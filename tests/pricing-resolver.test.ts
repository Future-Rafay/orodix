import { describe, expect, it } from "vitest";

import { resolveLinePrice } from "@/features/invoices/server/engine";
import { resolvePrice } from "@/features/pricing/server/resolver";

describe("resolvePrice", () => {
  it("prefers customer prices over group and base price", () => {
    const result = resolvePrice({
      basePrice: 120,
      fixedPrices: [
        { scope: "item", amount: 120 },
        { scope: "customer-group", amount: 100 },
        { scope: "customer", amount: 80 },
      ],
    });

    expect(result.source).toBe("customer");
    expect(result.startingPrice).toBe(80);
    expect(result.finalPrice).toBe(80);
  });

  it("falls back to customer-group price when no customer override exists", () => {
    const result = resolvePrice({
      basePrice: 120,
      fixedPrices: [
        { scope: "item", amount: 120 },
        { scope: "customer-group", amount: 95 },
      ],
    });

    expect(result.source).toBe("customer-group");
    expect(result.startingPrice).toBe(95);
  });

  it("applies discount rules deterministically", () => {
    const result = resolvePrice({
      basePrice: 100,
      discountRules: [
        { scope: "global", type: "fixed", value: 5, priority: 20, createdAt: "2026-01-02T00:00:00Z" },
        { scope: "customer-group", type: "percent", value: 10, priority: 10, createdAt: "2026-01-03T00:00:00Z" },
        { scope: "customer", type: "fixed", value: 15, priority: 10, createdAt: "2026-01-01T00:00:00Z" },
      ],
    });

    expect(result.appliedDiscounts.map((rule) => `${rule.scope}:${rule.amount}`)).toEqual([
      "customer:15",
      "customer-group:8.5",
      "global:5",
    ]);
    expect(result.finalPrice).toBe(71.5);
  });

  it("preserves manual unit price overrides ahead of pricing rules", () => {
    const result = resolveLinePrice({
      manualUnitPrice: true,
      draftUnitPrice: 64,
      basePrice: 120,
      fixedPrices: [{ scope: "customer", amount: 80 }],
    });

    expect(result.unitPrice).toBe(64);
    expect(result.priceSource).toBe("manual_override");
  });
});
