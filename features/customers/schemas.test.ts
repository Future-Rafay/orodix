import { describe, expect, it } from "vitest";

import { customerGroupSchema, paymentTermSchema } from "@/features/customers/schemas";

describe("customer lookup schemas", () => {
  it("accepts valid customer group payloads", () => {
    const result = customerGroupSchema.safeParse({
      name: "Wholesale",
      defaultDiscountPercent: 7.5,
      isActive: true,
    });

    expect(result.success).toBe(true);
  });

  it("rejects negative payment-term day values", () => {
    const result = paymentTermSchema.safeParse({
      name: "Net -5",
      daysDue: -5,
      isDefault: false,
      isActive: true,
    });

    expect(result.success).toBe(false);
  });
});
