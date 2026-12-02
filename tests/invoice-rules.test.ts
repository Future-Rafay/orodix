import { describe, expect, it } from "vitest";

import {
  buildDuplicateDraftInput,
  calculateInvoiceLine,
  calculateInvoiceSummary,
  deriveInvoiceStatus,
  resolveInvoiceDueDate,
  resolveLinePrice,
} from "@/features/invoices/server/engine";
import { filterInvoiceSelectableItems } from "@/features/invoices/server/item-selector";
import { buildInvoiceInventoryMovements, buildInvoiceIssueAmounts } from "@/features/invoices/server/issue";
import {
  canSendReminder,
  getNextReminderEligibleDate,
  isInvoiceOverdue,
  resolveReminderFee,
  resolveReminderLocale,
} from "@/features/invoices/server/rules";

describe("invoice calculations", () => {
  it("calculates simple exclusive-tax totals", () => {
    const line = calculateInvoiceLine({
      itemId: "item-1",
      description: "Widget",
      quantity: 2,
      unitSnapshot: "pcs",
      unitPrice: 10,
      discountType: "percent",
      discountValue: 10,
      taxProfileId: "tax-1",
      taxRate: 8.1,
      taxMode: "exclusive",
    });

    expect(line.grossAmount).toBe(20);
    expect(line.lineSubtotal).toBe(18);
    expect(line.lineDiscountAmount).toBe(2);
    expect(line.lineTaxAmount).toBe(1.46);
    expect(line.lineTotal).toBe(19.46);
  });

  it("calculates simple inclusive-tax totals", () => {
    const line = calculateInvoiceLine({
      itemId: "item-1",
      description: "Widget",
      quantity: 1,
      unitSnapshot: "pcs",
      unitPrice: 10.8,
      discountType: "fixed",
      discountValue: 0,
      taxProfileId: "tax-1",
      taxRate: 8,
      taxMode: "inclusive",
    });

    expect(line.lineSubtotal).toBe(10);
    expect(line.lineTaxAmount).toBe(0.8);
    expect(line.lineTotal).toBe(10.8);
  });

  it("supports invoice discount before final total", () => {
    const line = calculateInvoiceLine({
      itemId: "item-1",
      description: "Widget",
      quantity: 2,
      unitSnapshot: "pcs",
      unitPrice: 50,
      discountType: "fixed",
      discountValue: 0,
      taxProfileId: "tax-1",
      taxRate: 10,
      taxMode: "exclusive",
    });

    const summary = calculateInvoiceSummary({
      lines: [line],
      invoiceDiscountType: "percent",
      invoiceDiscountValue: 10,
      fees: 0,
      paid: 0,
    });

    expect(summary.subtotal).toBe(100);
    expect(summary.invoiceDiscount).toBe(10);
    expect(summary.tax).toBe(10);
    expect(summary.total).toBe(100);
    expect(summary.balance).toBe(100);
  });

  it("resolves line prices by manual, customer, group, then item base priority", () => {
    expect(
      resolveLinePrice({
        manualUnitPrice: true,
        draftUnitPrice: 88,
        basePrice: 100,
        fixedPrices: [{ scope: "customer", amount: 75 }],
      }),
    ).toMatchObject({ unitPrice: 88, priceSource: "manual_override" });

    expect(
      resolveLinePrice({
        draftUnitPrice: 0,
        basePrice: 100,
        fixedPrices: [
          { scope: "customer-group", amount: 90 },
          { scope: "customer", amount: 70 },
        ],
      }),
    ).toMatchObject({ unitPrice: 70, priceSource: "customer" });

    expect(
      resolveLinePrice({
        draftUnitPrice: 0,
        basePrice: 100,
        fixedPrices: [{ scope: "customer-group", amount: 90 }],
      }),
    ).toMatchObject({ unitPrice: 90, priceSource: "customer-group" });

    expect(resolveLinePrice({ draftUnitPrice: 0, basePrice: 100 })).toMatchObject({
      unitPrice: 100,
      priceSource: "item",
    });
  });
});

describe("due date rules", () => {
  it("prefers explicit due date over payment terms", () => {
    expect(
      resolveInvoiceDueDate({
        issueDate: "2026-04-21",
        explicitDueDate: "2026-05-10",
        invoicePaymentTermsDays: 14,
        customerPaymentTermsDays: 30,
      }),
    ).toBe("2026-05-10");
  });

  it("uses customer or tenant terms when due date is not entered", () => {
    expect(
      resolveInvoiceDueDate({
        issueDate: "2026-04-21",
        customerPaymentTermsDays: 14,
      }),
    ).toBe("2026-05-05");

    expect(
      resolveInvoiceDueDate({
        issueDate: "2026-04-21",
        tenantPaymentTermsDays: 30,
      }),
    ).toBe("2026-05-21");
  });
});

describe("status derivation", () => {
  it("marks invoices overdue only when unpaid and past due", () => {
    expect(
      isInvoiceOverdue({
        status: "issued",
        balanceAmount: 10,
        dueDate: "2026-04-01",
        today: "2026-04-21",
      }),
    ).toBe(true);

    expect(
      deriveInvoiceStatus({
        currentStatus: "sent",
        totalAmount: 100,
        paidAmount: 0,
        dueDate: "2026-04-30",
        today: "2026-04-21",
      }),
    ).toBe("sent");

    expect(
      deriveInvoiceStatus({
        currentStatus: "issued",
        totalAmount: 100,
        paidAmount: 25,
        dueDate: "2026-04-30",
        today: "2026-04-21",
      }),
    ).toBe("partially_paid");
  });
});

describe("invoice item selector", () => {
  it("only exposes active invoice-sellable tenant items supplied by the server query", () => {
    const items = [
      { id: "active", is_active: true, allow_sales_invoice: true },
      { id: "legacy", is_active: true },
      { id: "inactive", is_active: false, allow_sales_invoice: true },
      { id: "blocked", is_active: true, allow_sales_invoice: false },
    ].map((item) => ({
      tenant_id: "tenant-1",
      sku: item.id,
      barcode: null,
      item_type: "service" as const,
      name_translations: { en: item.id },
      description_translations: null,
      category_id: "category-1",
      subcategory_id: null,
      unit_of_measure: "hour",
      tax_profile_id: "tax-1",
      base_price: 10,
      cost_price: null,
      track_inventory: false,
      allow_negative_stock: false,
      reorder_level: null,
      image_path: null,
      created_at: "2026-05-21T00:00:00.000Z",
      updated_at: "2026-05-21T00:00:00.000Z",
      ...item,
    }));

    expect(filterInvoiceSelectableItems(items).map((item) => item.id)).toEqual(["active", "legacy"]);
  });
});

describe("invoice issue flow helpers", () => {
  it("adds fees and bounds issue balance from server-side summary values", () => {
    expect(
      buildInvoiceIssueAmounts({
        summary: {
          subtotal: 100,
          lineDiscountTotal: 0,
          invoiceDiscount: 0,
          discount: 0,
          tax: 8.1,
          fees: 0,
          total: 108.1,
          paid: 0,
          balance: 108.1,
        },
        existingFees: "5.00",
        paidAmount: "120.00",
      }),
    ).toEqual({ fees: 5, total: 113.1, balance: 0 });
  });

  it("posts inventory movement for stock items only and skips services", () => {
    expect(
      buildInvoiceInventoryMovements({
        postInventory: true,
        lines: [
          {
            itemId: "stock-item",
            description: "Stock item",
            quantity: 2,
            unitSnapshot: "pcs",
            trackInventory: true,
            sourceInventoryLocationId: "location-1",
          },
          {
            itemId: "service-item",
            description: "Service item",
            quantity: 3,
            unitSnapshot: "hour",
            trackInventory: false,
          },
        ],
      }),
    ).toEqual([
      {
        item_id: "stock-item",
        location_id: "location-1",
        quantity_delta: "-2",
        unit_snapshot: "pcs",
        metadata: {
          channel: "invoice",
          description: "Stock item",
        },
      },
    ]);

    expect(
      buildInvoiceInventoryMovements({
        postInventory: false,
        lines: [
          {
            itemId: "stock-item",
            description: "Stock item",
            quantity: 2,
            unitSnapshot: "pcs",
            trackInventory: true,
          },
        ],
      }),
    ).toEqual([]);
  });
});

describe("reminder rules", () => {
  it("blocks reminders until the configured interval is reached", () => {
    expect(getNextReminderEligibleDate("2026-04-15T08:00:00.000Z", 7)).toBe("2026-04-22");

    expect(
      canSendReminder({
        status: "overdue",
        balanceAmount: 120,
        dueDate: "2026-04-01",
        remindersDisabled: false,
        intervalDays: 7,
        lastReminderAt: "2026-04-15T08:00:00.000Z",
        today: "2026-04-21",
      }),
    ).toEqual({
      allowed: false,
      reason: "interval-not-reached",
      nextEligibleDate: "2026-04-22",
    });
  });

  it("resolves reminder fee and locale from invoice-first sources", () => {
    expect(resolveReminderFee({ invoiceFeeOverride: 12, customerFeeOverride: 7, tenantFee: 3 })).toBe(12);
    expect(resolveReminderFee({ customerFeeOverride: 7, tenantFee: 3 })).toBe(7);
    expect(resolveReminderFee({ tenantFee: 3 })).toBe(3);

    expect(
      resolveReminderLocale({
        snapshotLocaleCode: "de",
        documentLocale: "fr",
        customerPreferredLocale: "en",
        tenantDefaultLocale: "en",
      }),
    ).toBe("de");
  });
});

describe("duplicate rules", () => {
  it("duplicates to a new draft without notes when disabled and preserves line order", () => {
    const duplicated = buildDuplicateDraftInput({
      source: {
        branchId: "branch-1",
        customerId: "customer-1",
        issueDate: "2026-04-21",
        dueDate: "2026-04-30",
        paymentTermsId: "term-1",
        locale: "en",
        referenceNumber: "REF-1",
        customerNote: "customer",
        internalNote: "internal",
        lines: [
          {
            itemId: "item-1",
            description: "Line A",
            quantity: 1,
            unitSnapshot: "pcs",
            unitPrice: 10,
            discountType: "percent",
            discountValue: 0,
            taxProfileId: "tax-1",
          },
          {
            lineType: "custom_text",
            itemId: null,
            description: "Narrative",
            quantity: 1,
            unitSnapshot: "note",
            unitPrice: 0,
            discountType: "fixed",
            discountValue: 0,
            taxProfileId: "tax-1",
          },
        ],
      },
      options: {
        copyNotes: false,
        copyCustomLines: false,
      },
      refreshed: {
        issueDate: "2026-05-01",
      },
    });

    expect(duplicated.issueDate).toBe("2026-05-01");
    expect(duplicated.customerNote).toBe("");
    expect(duplicated.internalNote).toBe("");
    expect(duplicated.lines).toHaveLength(1);
    expect(duplicated.lines[0].description).toBe("Line A");
  });
});
