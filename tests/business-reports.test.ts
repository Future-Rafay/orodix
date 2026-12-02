import { describe, expect, it } from "vitest";

import {
  buildReportDateRange,
  calculateDaysOverdue,
  calculateBusinessReport,
  filterReportInvoices,
} from "@/features/reports/server/service";

const invoices = [
  {
    id: "invoice-1",
    branch_id: "branch-1",
    customer_id: "customer-1",
    issue_date: "2026-04-20",
    due_date: "2026-04-30",
    status: "issued",
    sales_channel: "invoice",
    document_number: "INV-1001",
    subtotal_amount: 100,
    discount_amount: 0,
    total_amount: 108.1,
    paid_amount: 50,
    balance_amount: 58.1,
    tax_amount: 8.1,
    customer: {
      display_name: "Acme GmbH",
      email: "billing@acme.test",
      customer_group_id: "group-1",
    },
    branch: { name: "Zurich" },
  },
  {
    id: "invoice-2",
    branch_id: "branch-1",
    customer_id: "customer-2",
    issue_date: "2026-04-20",
    due_date: "2026-04-25",
    status: "overdue",
    sales_channel: "ecommerce",
    document_number: "INV-1002",
    subtotal_amount: 200,
    discount_amount: 0,
    total_amount: 216.2,
    paid_amount: 0,
    balance_amount: 216.2,
    tax_amount: 16.2,
    customer: {
      display_name: "Beta AG",
      email: "finance@beta.test",
      customer_group_id: "group-2",
    },
    branch: { name: "Zurich" },
  },
  {
    id: "invoice-3",
    branch_id: "branch-2",
    customer_id: "customer-1",
    issue_date: "2026-05-02",
    due_date: "2026-05-20",
    status: "paid",
    sales_channel: "invoice",
    document_number: "INV-1003",
    subtotal_amount: 50,
    discount_amount: 0,
    total_amount: 54.05,
    paid_amount: 54.05,
    balance_amount: 0,
    tax_amount: 4.05,
    customer: {
      display_name: "Acme GmbH",
      email: "billing@acme.test",
      customer_group_id: "group-1",
    },
    branch: { name: "Bern" },
  },
];

const payments = [
  {
    id: "payment-1",
    invoice_id: "invoice-1",
    payment_date: "2026-04-21",
    payment_method: "bank_transfer",
    amount: 50,
    reference: "PAY-1",
    invoice: {
      document_number: "INV-1001",
      sales_channel: "invoice",
      customer: [{ display_name: "Acme GmbH" }],
      branch: [{ name: "Zurich" }],
    },
  },
  {
    id: "payment-2",
    invoice_id: "invoice-3",
    payment_date: "2026-05-03",
    payment_method: "cash",
    amount: 54.05,
    reference: "PAY-2",
    invoice: {
      document_number: "INV-1003",
      sales_channel: "invoice",
      customer: [{ display_name: "Acme GmbH" }],
      branch: [{ name: "Bern" }],
    },
  },
];

const lines = [
  {
    invoice_id: "invoice-1",
    item_id: "item-1",
    tax_profile_id: "tax-1",
    description: "Consulting",
    quantity: 2,
    line_total: 108.1,
    line_tax_amount: 8.1,
    tax_rate: 8.1,
    item: {
      sku: "CONSULT",
      name_translations: { en: "Consulting" },
      category_id: "category-services",
      subcategory_id: null,
    },
    taxProfile: { code: "VAT81", name: "VAT 8.1%" },
  },
  {
    invoice_id: "invoice-2",
    item_id: "item-2",
    tax_profile_id: "tax-1",
    description: "POS terminal",
    quantity: 1,
    line_total: 216.2,
    line_tax_amount: 16.2,
    tax_rate: 8.1,
    item: {
      sku: "POS-1",
      name_translations: { en: "POS terminal" },
      category_id: "category-hardware",
      subcategory_id: null,
    },
    taxProfile: { code: "VAT81", name: "VAT 8.1%" },
  },
  {
    invoice_id: "invoice-3",
    item_id: "item-3",
    tax_profile_id: "tax-2",
    description: "Monthly support",
    quantity: 1,
    line_total: 54.05,
    line_tax_amount: 4.05,
    tax_rate: 8.1,
    item: {
      sku: "SUPPORT",
      name_translations: { en: "Monthly support" },
      category_id: "category-services",
      subcategory_id: "subcategory-support",
    },
    taxProfile: { code: "RED81", name: "Reduced 8.1%" },
  },
];

describe("business reports", () => {
  it("totals daily sales correctly", () => {
    const report = calculateBusinessReport({
      key: "daily-sales",
      locale: "en",
      invoices,
      payments,
      lines,
    });

    expect(report.cards).toEqual([
      { label: "Sales documents", value: 3 },
      { label: "Subtotal", value: 350 },
      { label: "Discount", value: 0 },
      { label: "Tax", value: 28.35 },
      { label: "Total sales", value: 378.35 },
      { label: "Payments received", value: 104.05 },
    ]);
    expect(report.rows).toContainEqual({
      date: "2026-04-20",
      document_count: 2,
      subtotal_amount: 300,
      discount_amount: 0,
      tax_amount: 24.3,
      total_amount: 324.3,
      paid_amount: 0,
    });
    expect(report.rows).toContainEqual({
      date: "2026-04-21",
      document_count: 0,
      subtotal_amount: 0,
      discount_amount: 0,
      tax_amount: 0,
      total_amount: 0,
      paid_amount: 50,
    });
  });

  it("summarizes monthly sales with the required totals", () => {
    const report = calculateBusinessReport({
      key: "monthly-sales-summary",
      locale: "en",
      invoices,
      payments,
      lines,
    });

    expect(report.cards).toEqual([
      { label: "Invoice count", value: 3 },
      { label: "Total sales", value: 378.35 },
      { label: "Paid total", value: 104.05 },
      { label: "Unpaid total", value: 274.3 },
      { label: "Tax total", value: 28.35 },
      { label: "Discount total", value: 0 },
    ]);
    expect(report.rows).toContainEqual({
      month: "2026-04",
      invoice_count: 2,
      gross_amount: 324.3,
      tax_amount: 24.3,
      discount_amount: 0,
      paid_amount: 50,
      unpaid_amount: 274.3,
    });
  });

  it("supports an exact daily date filter range", () => {
    expect(buildReportDateRange({ date: "2026-04-20" })).toEqual({
      dateFrom: "2026-04-20",
      dateTo: "2026-04-20",
    });
  });

  it("aggregates sales by customer and keeps outstanding balances", () => {
    const report = calculateBusinessReport({
      key: "sales-by-customer",
      locale: "en",
      invoices,
      payments,
      lines,
    });

    expect(report.rows[0]).toEqual({
      customer_name: "Beta AG",
      invoice_count: 1,
      total_amount: 216.2,
      paid_amount: 0,
      balance_amount: 216.2,
    });
    expect(report.rows[1]).toEqual({
      customer_name: "Acme GmbH",
      invoice_count: 2,
      total_amount: 162.15,
      paid_amount: 104.05,
      balance_amount: 58.1,
    });
  });

  it("aggregates sales by item and tax summary totals", () => {
    const itemReport = calculateBusinessReport({
      key: "sales-by-item",
      locale: "en",
      invoices,
      payments,
      lines,
    });
    const taxReport = calculateBusinessReport({
      key: "tax-summary",
      locale: "en",
      invoices,
      payments,
      lines,
    });

    expect(itemReport.cards).toContainEqual({ label: "Sales", value: 378.35 });
    expect(itemReport.rows[0]).toEqual({
      item_name: "POS terminal",
      sku: "POS-1",
      quantity: 1,
      sales_amount: 216.2,
      average_price: 216.2,
    });
    expect(taxReport.rows).toEqual([
      {
        tax_profile: "VAT81 - VAT 8.1%",
        taxable_amount: 300,
        tax_amount: 24.3,
        gross_amount: 324.3,
      },
      {
        tax_profile: "RED81 - Reduced 8.1%",
        taxable_amount: 50,
        tax_amount: 4.05,
        gross_amount: 54.05,
      },
    ]);
  });

  it("applies server-side branch, channel, customer group, and search filters consistently", () => {
    const filtered = filterReportInvoices(invoices, {
      branchId: "branch-1",
      channel: "ecommerce",
      customerGroupId: "group-2",
      q: "beta",
    });

    expect(filtered).toHaveLength(1);
    expect(filtered[0].document_number).toBe("INV-1002");
  });

  it("filters item and tax reports by catalog category", () => {
    const itemReport = calculateBusinessReport({
      key: "sales-by-item",
      locale: "en",
      invoices,
      payments,
      lines,
      filters: { categoryId: "category-services" },
    });
    const taxReport = calculateBusinessReport({
      key: "tax-summary",
      locale: "en",
      invoices,
      payments,
      lines,
      filters: { categoryId: "category-services" },
    });

    expect(itemReport.rows).toEqual([
      {
        item_name: "Consulting",
        sku: "CONSULT",
        quantity: 2,
        sales_amount: 108.1,
        average_price: 54.05,
      },
      {
        item_name: "Monthly support",
        sku: "SUPPORT",
        quantity: 1,
        sales_amount: 54.05,
        average_price: 54.05,
      },
    ]);
    expect(taxReport.rows).toEqual([
      {
        tax_profile: "VAT81 - VAT 8.1%",
        taxable_amount: 100,
        tax_amount: 8.1,
        gross_amount: 108.1,
      },
      {
        tax_profile: "RED81 - Reduced 8.1%",
        taxable_amount: 50,
        tax_amount: 4.05,
        gross_amount: 54.05,
      },
    ]);
  });

  it("builds monthly invoice detail rows instead of grouped month buckets", () => {
    const report = calculateBusinessReport({
      key: "monthly-invoices",
      locale: "en",
      invoices: invoices.filter((invoice) =>
        invoice.issue_date.startsWith("2026-04"),
      ),
      payments,
      lines,
    });

    expect(report.cards).toContainEqual({ label: "Invoices", value: 2 });
    expect(report.rows).toContainEqual(
      expect.objectContaining({
        document_number: "INV-1002",
        customer_name: "Beta AG",
        status: "overdue",
        total_amount: 216.2,
        balance_amount: 216.2,
      }),
    );
  });

  it("excludes fully paid invoices from unpaid report and calculates overdue totals by due date", () => {
    const report = calculateBusinessReport({
      key: "unpaid-overdue-invoices",
      locale: "en",
      invoices,
      payments,
      lines,
      asOfDate: "2026-05-04",
    });

    expect(report.cards).toEqual([
      { label: "Unpaid invoices", value: 2 },
      { label: "Overdue invoices", value: 2 },
      { label: "Outstanding", value: 274.3 },
      { label: "Overdue outstanding", value: 274.3 },
    ]);
    expect(report.columns.map((column) => column.label)).toEqual([
      "Invoice number",
      "Invoice date",
      "Customer",
      "Due date",
      "Days overdue",
      "Status",
      "Total",
      "Balance",
    ]);
    expect(report.rows).toEqual([
      {
        document_number: "INV-1002",
        issue_date: "2026-04-20",
        customer_name: "Beta AG",
        due_date: "2026-04-25",
        days_overdue: 9,
        status: "overdue",
        total_amount: 216.2,
        balance_amount: 216.2,
      },
      {
        document_number: "INV-1001",
        issue_date: "2026-04-20",
        customer_name: "Acme GmbH",
        due_date: "2026-04-30",
        days_overdue: 4,
        status: "issued",
        total_amount: 108.1,
        balance_amount: 58.1,
      },
    ]);
    expect(report.rows).not.toContainEqual(
      expect.objectContaining({ document_number: "INV-1003" }),
    );
  });

  it("uses due date rather than invoice status for overdue-only receivables filtering", () => {
    const filtered = filterReportInvoices(invoices, { overdueOnly: true });

    expect(filtered.map((invoice) => invoice.document_number)).toContain(
      "INV-1001",
    );
    expect(filtered.map((invoice) => invoice.document_number)).not.toContain(
      "INV-1003",
    );
  });

  it("calculates days overdue from date-only values", () => {
    expect(calculateDaysOverdue("2026-05-04", "2026-05-04")).toBe(0);
    expect(calculateDaysOverdue("2026-05-03", "2026-05-04")).toBe(1);
    expect(calculateDaysOverdue("2026-05-05", "2026-05-04")).toBe(0);
  });

  it("builds payments report rows from payment allocations", () => {
    const report = calculateBusinessReport({
      key: "payments-received",
      locale: "en",
      invoices,
      payments,
      lines,
    });

    expect(report.columns.map((column) => column.label)).toEqual([
      "Payment date",
      "Invoice number",
      "Customer",
      "Payment method",
      "Amount",
      "Branch",
    ]);
    expect(report.rows).toEqual([
      {
        payment_date: "2026-05-03",
        document_number: "INV-1003",
        customer_name: "Acme GmbH",
        payment_method: "cash",
        amount: 54.05,
        branch_name: "Bern",
      },
      {
        payment_date: "2026-04-21",
        document_number: "INV-1001",
        customer_name: "Acme GmbH",
        payment_method: "bank_transfer",
        amount: 50,
        branch_name: "Zurich",
      },
    ]);
  });
});
