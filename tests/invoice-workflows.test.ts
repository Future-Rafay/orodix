import { describe, expect, it } from "vitest";

import { buildDuplicateDraftInput, deriveInvoiceStatus } from "@/features/invoices/server/engine";

describe("invoice workflow integration rules", () => {
  it("partial payment transitions invoice to partially_paid", () => {
    expect(
      deriveInvoiceStatus({
        currentStatus: "issued",
        totalAmount: 200,
        paidAmount: 80,
        dueDate: "2026-04-30",
        today: "2026-04-21",
      }),
    ).toBe("partially_paid");
  });

  it("final payment transitions invoice to paid", () => {
    expect(
      deriveInvoiceStatus({
        currentStatus: "partially_paid",
        totalAmount: 200,
        paidAmount: 200,
        dueDate: "2026-04-30",
        today: "2026-04-21",
      }),
    ).toBe("paid");
  });

  it("duplicate with refresh_prices takes refreshed unit prices and does not copy payment state", () => {
    const duplicated = buildDuplicateDraftInput({
      source: {
        branchId: "branch-1",
        customerId: "customer-1",
        issueDate: "2026-04-21",
        dueDate: "2026-04-30",
        locale: "en",
        lines: [
          {
            itemId: "item-1",
            description: "Widget",
            quantity: 1,
            unitSnapshot: "pcs",
            unitPrice: 40,
            discountType: "fixed",
            discountValue: 0,
            taxProfileId: "tax-1",
          },
        ],
      },
      options: {
        refreshPrices: true,
      },
      refreshed: {
        lines: [
          {
            itemId: "item-1",
            description: "Widget",
            quantity: 1,
            unitSnapshot: "pcs",
            unitPrice: 55,
            discountType: "fixed",
            discountValue: 0,
            taxProfileId: "tax-1",
          },
        ],
      },
    });

    expect(duplicated.lines[0].unitPrice).toBe(55);
    expect(duplicated.referenceNumber ?? "").toBe("");
  });
});
