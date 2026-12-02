import { describe, expect, it } from "vitest";

import { customerItemPriceSchema } from "@/features/customers/schemas";

describe("optional pricing fields", () => {
  it("treats an empty fixed price as not set, so a percent-only override never becomes CHF 0", () => {
    const parsed = customerItemPriceSchema.parse({ itemId: "00000000-0000-4000-8000-000000000001", fixedPrice: "", discountPercent: "10" });
    expect(parsed.fixedPrice).toBeUndefined();
    expect(parsed.discountPercent).toBe(10);
  });

  it("still accepts a real 0 and rejects negatives", () => {
    expect(customerItemPriceSchema.parse({ itemId: "00000000-0000-4000-8000-000000000001", fixedPrice: "0" }).fixedPrice).toBe(0);
    expect(customerItemPriceSchema.safeParse({ itemId: "00000000-0000-4000-8000-000000000001", fixedPrice: "-5" }).success).toBe(false);
  });
});
