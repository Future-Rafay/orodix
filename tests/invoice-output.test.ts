import { describe, expect, it, vi } from "vitest";

import { buildInvoiceDocumentModel, buildInvoicePdf } from "@/features/invoices/server/document-rendering";
import { deliverInvoiceByEmail, logInvoiceOutputEvent } from "@/features/invoices/server/output";
import type { InvoiceLineRecord, InvoiceRecord } from "@/features/invoices/types";

const invoice: InvoiceRecord & {
  customer?: { display_name: string; legal_name: string | null; email: string };
} = {
  id: "invoice-1",
  tenant_id: "tenant-1",
  branch_id: "branch-1",
  customer_id: "customer-1",
  status: "issued",
  document_number: "INV-1001",
  issue_date: "2026-04-20",
  due_date: "2026-04-30",
  document_locale: "en",
  reference_number: null,
  customer_note: null,
  internal_note: null,
  currency_code: "CHF",
  subtotal_amount: 100,
  discount_amount: 0,
  tax_amount: 8.1,
  fee_amount: 0,
  total_amount: 108.1,
  paid_amount: 0,
  balance_amount: 108.1,
  reminder_fee_override: null,
  issued_at: "2026-04-20T10:00:00Z",
  issued_by: "user-1",
  sent_at: null,
  last_emailed_at: null,
  last_printed_at: null,
  email_recipient_snapshot: null,
  snapshot_data: {
    tenant: {
      name: "Acme Holding",
    },
    customer: {
      displayName: "Acme GmbH",
      legalName: "Acme GmbH",
      email: "billing@acme.test",
    },
    branch: {
      name: "Zurich HQ",
      code: "ZH",
    },
    locale_code: "de",
    templateVersion: "v2",
    issueDate: "2026-04-20",
    dueDate: "2026-04-30",
    paymentTerms: {
      name: "14 Tage netto",
    },
    lines: [
      {
        description: "Beratung",
        quantity: 2,
        unitSnapshot: "Std",
        unitPrice: 50,
        lineSubtotal: 100,
        lineTaxAmount: 8.1,
        lineTotal: 108.1,
        taxRate: 8.1,
        taxName: "MWST",
      },
    ],
    totals: {
      subtotal: 100,
      tax: 8.1,
      total: 108.1,
      paid: 0,
      balance: 108.1,
    },
  },
  created_at: "2026-04-20T10:00:00Z",
  updated_at: "2026-04-20T10:00:00Z",
  customer: {
    display_name: "Acme GmbH",
    legal_name: "Acme GmbH",
    email: "billing@acme.test",
  },
};

const lines: InvoiceLineRecord[] = [
  {
    id: "line-1",
    tenant_id: "tenant-1",
    invoice_id: "invoice-1",
    sort_order: 1,
    item_id: "item-1",
    description: "Consulting",
    quantity: 2,
    unit_snapshot: "hours",
    unit_price: 50,
    discount_type: "fixed",
    discount_value: 0,
    tax_profile_id: "tax-1",
    tax_rate: 8.1,
    line_subtotal: 100,
    line_discount_amount: 0,
    line_tax_amount: 8.1,
    line_total: 108.1,
    line_snapshot: null,
    created_at: "2026-04-20T10:00:00Z",
  },
];

describe("invoice output email delivery", () => {
  it("sends invoice emails, logs pending and sent events, and updates timestamps", async () => {
    const logDelivery = vi.fn(async () => undefined);
    const updateInvoiceOutputTimestamps = vi.fn(async () => undefined);
    const sendEmail = vi.fn(async () => ({ id: "resend-123" }));

    const result = await deliverInvoiceByEmail(
      {
        logDelivery,
        updateInvoiceOutputTimestamps,
        sendEmail,
      },
      {
        tenantId: "tenant-1",
        invoice,
        lines,
        actorId: "user-1",
        from: "Orodix <invoices@orodix.local>",
      },
    );

    expect(result).toEqual({
      recipient: "billing@acme.test",
      providerReference: "resend-123",
    });
    expect(sendEmail).toHaveBeenCalledOnce();
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: "Rechnung INV-1001 von Acme Holding",
        replyTo: undefined,
      }),
    );
    expect(logDelivery).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        channel: "email",
        status: "pending",
        recipient: "billing@acme.test",
        localeCode: "de",
      }),
    );
    expect(logDelivery).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        channel: "email",
        status: "sent",
        providerReference: "resend-123",
      }),
    );
    expect(updateInvoiceOutputTimestamps).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: "tenant-1",
        invoiceId: "invoice-1",
        sentAt: expect.any(String),
        lastEmailedAt: expect.any(String),
        emailRecipientSnapshot: "billing@acme.test",
        markIssuedAsSent: true,
      }),
    );
  });

  it("logs failed email attempts and rethrows provider errors", async () => {
    const logDelivery = vi.fn(async () => undefined);
    const updateInvoiceOutputTimestamps = vi.fn(async () => undefined);
    const sendEmail = vi.fn(async () => {
      throw new Error("resend-send-failed");
    });

    await expect(
      deliverInvoiceByEmail(
        {
          logDelivery,
          updateInvoiceOutputTimestamps,
          sendEmail,
        },
        {
          tenantId: "tenant-1",
          invoice,
          lines,
          actorId: "user-1",
          from: "Orodix <invoices@orodix.local>",
        },
      ),
    ).rejects.toThrow("resend-send-failed");

    expect(logDelivery).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        channel: "email",
        status: "failed",
        errorMessage: "resend-send-failed",
      }),
    );
    expect(updateInvoiceOutputTimestamps).not.toHaveBeenCalled();
  });

  it("rejects invoice email delivery when the customer email is missing", async () => {
    await expect(
      deliverInvoiceByEmail(
        {
          logDelivery: vi.fn(async () => undefined),
          updateInvoiceOutputTimestamps: vi.fn(async () => undefined),
          sendEmail: vi.fn(async () => ({ id: "resend-123" })),
        },
        {
          tenantId: "tenant-1",
          invoice: {
            ...invoice,
            customer: {
              display_name: "Acme GmbH",
              legal_name: "Acme GmbH",
              email: "",
            },
            snapshot_data: {
              ...(invoice.snapshot_data ?? {}),
              customer: {
                displayName: "Acme GmbH",
                legalName: "Acme GmbH",
                email: "",
              },
            },
          },
          lines,
          actorId: "user-1",
          from: "Orodix <invoices@orodix.local>",
        },
      ),
    ).rejects.toThrow("missing-customer-email");
  });

  it("uses an explicit recipient override and logs the actual recipient", async () => {
    const logDelivery = vi.fn(async () => undefined);
    const updateInvoiceOutputTimestamps = vi.fn(async () => undefined);
    const sendEmail = vi.fn(async () => ({ id: "resend-456" }));

    const result = await deliverInvoiceByEmail(
      {
        logDelivery,
        updateInvoiceOutputTimestamps,
        sendEmail,
      },
      {
        tenantId: "tenant-1",
        invoice,
        lines,
        actorId: "user-1",
        from: "Billing <billing@orodix.test>",
        replyTo: "support@orodix.test",
        recipientEmail: "override@example.com",
      },
    );

    expect(result.recipient).toBe("override@example.com");
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ["override@example.com"],
        replyTo: ["support@orodix.test"],
      }),
    );
    expect(logDelivery).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        recipient: "override@example.com",
      }),
    );
  });

  it("resolves current customer email before issued snapshot email", async () => {
    const sendEmail = vi.fn(async () => ({ id: "resend-current" }));

    const result = await deliverInvoiceByEmail(
      {
        logDelivery: vi.fn(async () => undefined),
        updateInvoiceOutputTimestamps: vi.fn(async () => undefined),
        sendEmail,
      },
      {
        tenantId: "tenant-1",
        invoice: {
          ...invoice,
          customer: {
            display_name: "Acme GmbH",
            legal_name: "Acme GmbH",
            email: "current-customer@acme.test",
          },
        },
        lines,
        actorId: "user-1",
        from: "Billing <billing@orodix.test>",
      },
    );

    expect(result.recipient).toBe("current-customer@acme.test");
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ["current-customer@acme.test"],
      }),
    );
  });

  it("falls back to issued customer snapshot when current customer email is missing", async () => {
    const result = await deliverInvoiceByEmail(
      {
        logDelivery: vi.fn(async () => undefined),
        updateInvoiceOutputTimestamps: vi.fn(async () => undefined),
        sendEmail: vi.fn(async () => ({ id: "resend-snapshot" })),
      },
      {
        tenantId: "tenant-1",
        invoice: {
          ...invoice,
          customer: {
            display_name: "Acme GmbH",
            legal_name: "Acme GmbH",
            email: "",
          },
        },
        lines,
        actorId: "user-1",
        from: "Billing <billing@orodix.test>",
      },
    );

    expect(result.recipient).toBe("billing@acme.test");
  });

  it("rejects invalid recipient emails before provider send", async () => {
    const sendEmail = vi.fn(async () => ({ id: "resend-invalid" }));

    await expect(
      deliverInvoiceByEmail(
        {
          logDelivery: vi.fn(async () => undefined),
          updateInvoiceOutputTimestamps: vi.fn(async () => undefined),
          sendEmail,
        },
        {
          tenantId: "tenant-1",
          invoice,
          lines,
          actorId: "user-1",
          from: "Billing <billing@orodix.test>",
          recipientEmail: "invalid",
        },
      ),
    ).rejects.toThrow("invalid-recipient-email");

    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe("invoice output logging", () => {
  it("logs print actions and updates the last printed timestamp", async () => {
    const logDelivery = vi.fn(async () => undefined);
    const updateInvoiceOutputTimestamps = vi.fn(async () => undefined);

    await logInvoiceOutputEvent(
      {
        logDelivery,
        updateInvoiceOutputTimestamps,
      },
      {
        tenantId: "tenant-1",
        invoice,
        lines,
        actorId: "user-1",
        channel: "print",
      },
    );

    expect(logDelivery).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: "print",
        status: "printed",
      }),
    );
    expect(updateInvoiceOutputTimestamps).toHaveBeenCalledWith(
      expect.objectContaining({
        invoiceId: "invoice-1",
        lastPrintedAt: expect.any(String),
      }),
    );
  });

  it("builds a non-empty PDF payload for invoice delivery", () => {
    const pdf = buildInvoicePdf({ invoice, lines });
    expect(Buffer.isBuffer(pdf)).toBe(true);
    expect(pdf.byteLength).toBeGreaterThan(200);
  });

  it("shows live paid and balance amounts and one tax row per rate", () => {
    const model = buildInvoiceDocumentModel({
      invoice: {
        ...invoice,
        paid_amount: 50,
        balance_amount: 12.5,
        snapshot_data: {
          ...(invoice.snapshot_data as Record<string, unknown>),
          tax_summary: [
            { taxName: "Standard VAT", taxRate: 8.1, taxAmount: 1.1 },
            { taxName: "Standard VAT", taxRate: 8.1, taxAmount: 2.2 },
            { taxName: "Reduced VAT", taxRate: 2.6, taxAmount: 0.5 },
          ],
        },
      },
      lines,
    });
    expect(model.paid).toBe(50);
    expect(model.balance).toBe(12.5);
    expect(model.taxSummary).toEqual([
      { taxName: "Standard VAT", taxRate: 8.1, taxAmount: 3.3 },
      { taxName: "Reduced VAT", taxRate: 2.6, taxAmount: 0.5 },
    ]);
  });

  it("builds the document model from the issued snapshot first", () => {
    const model = buildInvoiceDocumentModel({
      invoice: {
        ...invoice,
        customer: {
          display_name: "Changed Customer",
          legal_name: "Changed Customer AG",
          email: "changed@acme.test",
        },
      },
      lines: [
        {
          ...lines[0],
          description: "Changed mutable line",
          unit_snapshot: "days",
          unit_price: 999,
          line_total: 999,
        },
      ],
    });

    expect(model.locale).toBe("de");
    expect(model.companyName).toBe("Acme Holding");
    expect(model.branchName).toBe("Zurich HQ");
    expect(model.customerName).toBe("Acme GmbH");
    expect(model.customerEmail).toBe("billing@acme.test");
    expect(model.lines[0].description).toBe("Beratung");
    expect(model.lines[0].unitSnapshot).toBe("Std");
    expect(model.lines[0].unitPrice).toBe(50);
    expect(model.paymentTermsName).toBe("14 Tage netto");
  });

  it("logs download actions without mutating last printed timestamp", async () => {
    const logDelivery = vi.fn(async () => undefined);
    const updateInvoiceOutputTimestamps = vi.fn(async () => undefined);

    await logInvoiceOutputEvent(
      {
        logDelivery,
        updateInvoiceOutputTimestamps,
      },
      {
        tenantId: "tenant-1",
        invoice,
        lines,
        actorId: "user-1",
        channel: "download",
      },
    );

    expect(logDelivery).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: "download",
        status: "downloaded",
        localeCode: "de",
      }),
    );
    expect(updateInvoiceOutputTimestamps).not.toHaveBeenCalled();
  });
});
