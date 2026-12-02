import { describe, expect, it } from "vitest";

import { countLowStock, summarizeInvoices } from "@/features/dashboard/server/summary";

const today = "2026-12-02";

describe("summarizeInvoices", () => {
  it("splits drafts, awaiting and overdue, and ignores closed invoices", () => {
    const result = summarizeInvoices(
      [
        { status: "draft", total_amount: "100.50", balance_amount: "100.50", due_date: "2026-12-30" },
        { status: "issued", total_amount: "200", balance_amount: "200", due_date: "2026-12-10" },
        { status: "partially_paid", total_amount: "300", balance_amount: "120", due_date: "2026-12-20" },
        { status: "issued", total_amount: "50", balance_amount: "50", due_date: "2026-11-01" },
        { status: "paid", total_amount: "80", balance_amount: "0", due_date: "2026-11-01" },
        { status: "void", total_amount: "90", balance_amount: "90", due_date: "2026-11-01" },
      ],
      today,
    );

    expect(result).toEqual({
      draftCount: 1,
      draftTotal: 100.5,
      openCount: 3,
      awaitingCount: 2,
      awaitingBalance: 320,
      overdueCount: 1,
      overdueBalance: 50,
    });
  });

  it("returns zeros for a new workspace", () => {
    expect(summarizeInvoices([], today).openCount).toBe(0);
  });
});

describe("countLowStock", () => {
  it("counts items at or below their reorder level and skips items without one", () => {
    expect(
      countLowStock([
        { reorder_level: "5", quantity_on_hand: "5" },
        { reorder_level: 5, quantity_on_hand: 2 },
        { reorder_level: 5, quantity_on_hand: 9 },
        { reorder_level: null, quantity_on_hand: 0 },
      ]),
    ).toBe(2);
  });
});
