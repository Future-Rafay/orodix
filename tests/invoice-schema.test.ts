import { describe, expect, it } from "vitest";

import { invoiceDraftSchema } from "@/features/invoices/schemas";

const base = {
  branchId: "00000000-0000-4000-8000-000000000001",
  customerId: "00000000-0000-4000-8000-000000000002",
  issueDate: "2026-12-03",
  locale: "en",
  lines: [{ itemId: null, description: "Battery", quantity: 1, unitSnapshot: "pc", unitPrice: 100, discountType: "percent", discountValue: 0, taxProfileId: "00000000-0000-4000-8000-000000000003" }],
};

describe("invoiceDraftSchema", () => {
  it("rejects an invoice-level discount until VAT is calculated after it", () => {
    expect(invoiceDraftSchema.safeParse({ ...base, invoiceDiscountType: "percent", invoiceDiscountValue: 10 }).success).toBe(false);
    expect(invoiceDraftSchema.safeParse({ ...base, invoiceDiscountType: null, invoiceDiscountValue: 0 }).success).toBe(true);
  });
});
