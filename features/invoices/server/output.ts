import { buildInvoiceEmailTemplate } from "@/emails/invoice-sent";
import { buildInvoiceDocumentModel, buildInvoicePdf, formatInvoiceDocumentDate, formatInvoiceDocumentMoney } from "@/features/invoices/server/document-rendering";
import type { InvoiceLineRecord, InvoiceRecord } from "@/features/invoices/types";
import type { sendResendEmail } from "@/lib/email/resend-client";
import type { Locale } from "@/lib/i18n";

type DeliveryChannel = "email" | "print" | "download";
type DeliveryStatus = "pending" | "sent" | "failed" | "printed" | "downloaded";

type InvoiceDeliveryInput = {
  tenantId: string;
  invoice: InvoiceRecord & {
    customer?: {
      display_name: string;
      legal_name: string | null;
      email?: string | null;
    };
    branch?: {
      name: string;
      code: string;
    };
  };
  lines: InvoiceLineRecord[];
  actorId: string | null;
};

type DeliveryLogParams = {
  tenantId: string;
  documentId: string;
  channel: DeliveryChannel;
  status: DeliveryStatus;
  recipient?: string | null;
  provider?: string | null;
  providerReference?: string | null;
  errorMessage?: string | null;
  localeCode?: string | null;
  metadata?: Record<string, unknown>;
  createdBy?: string | null;
};

type DeliveryDependencies = {
  logDelivery: (params: DeliveryLogParams) => Promise<void>;
  updateInvoiceOutputTimestamps: (params: {
    tenantId: string;
    invoiceId: string;
    lastEmailedAt?: string;
    lastPrintedAt?: string;
    sentAt?: string;
    emailRecipientSnapshot?: string;
    markIssuedAsSent?: boolean;
  }) => Promise<void>;
  sendEmail: typeof sendResendEmail;
};

function getDocumentLocale(params: { invoice: InvoiceDeliveryInput["invoice"]; locale?: Locale }) {
  const snapshotLocale = params.invoice.snapshot_data?.locale_code;
  if (snapshotLocale === "de" || snapshotLocale === "fr" || snapshotLocale === "en") {
    return snapshotLocale;
  }
  return params.locale ?? params.invoice.document_locale ?? "en";
}

function getTemplateVersion(invoice: InvoiceDeliveryInput["invoice"]) {
  const snapshotTemplate = invoice.snapshot_data?.templateVersion;
  return typeof snapshotTemplate === "string" && snapshotTemplate.length > 0 ? snapshotTemplate : "v1";
}

function getSnapshotCustomerEmail(invoice: InvoiceDeliveryInput["invoice"]) {
  const snapshotCustomer = invoice.snapshot_data?.customer;

  if (
    snapshotCustomer &&
    typeof snapshotCustomer === "object" &&
    "email" in snapshotCustomer &&
    typeof snapshotCustomer.email === "string"
  ) {
    return snapshotCustomer.email.trim() || null;
  }

  return null;
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function buildDeliveryMetadata(params: {
  invoice: InvoiceDeliveryInput["invoice"];
  locale: Locale;
  filename: string;
  templateKey?: string;
  extra?: Record<string, unknown>;
}) {
  return {
    invoice_number: params.invoice.document_number,
    locale_code: params.locale,
    template_version: getTemplateVersion(params.invoice),
    pdf_filename: params.filename,
    ...(params.templateKey ? { template_key: params.templateKey } : {}),
    ...(params.extra ?? {}),
  };
}

export { buildInvoicePdf } from "@/features/invoices/server/document-rendering";

export function buildInvoiceCsv(params: {
  rows: Array<Record<string, string | number | null | undefined>>;
  columns: Array<{ key: string; label: string }>;
}) {
  const header = params.columns.map((column) => column.label).join(",");
  const body = params.rows.map((row) =>
    params.columns
      .map((column) => {
        const value = row[column.key];
        const normalized = value == null ? "" : String(value);
        // Text starting with = + - @ (e.g. a shopper's name "=HYPERLINK(...)") would run as a formula in Excel.
        const safe = typeof value === "string" && /^[=+\-@\t\r]/.test(normalized) && Number.isNaN(Number(normalized)) ? `'${normalized}` : normalized;
        const escaped = safe.replace(/"/g, '""');
        return `"${escaped}"`;
      })
      .join(","),
  );

  return [header, ...body].join("\n");
}

export async function logInvoiceOutputEvent(
  deps: Pick<DeliveryDependencies, "logDelivery" | "updateInvoiceOutputTimestamps">,
  params: InvoiceDeliveryInput & { channel: "print" | "download" },
) {
  const timestamp = new Date().toISOString();
  const locale = getDocumentLocale({ invoice: params.invoice });
  const model = buildInvoiceDocumentModel({
    invoice: params.invoice,
    lines: params.lines,
  });
  const status = params.channel === "print" ? "printed" : "downloaded";

  await deps.logDelivery({
    tenantId: params.tenantId,
    documentId: params.invoice.id,
    channel: params.channel,
    status,
    recipient: model.customerEmail,
    localeCode: locale,
    metadata: buildDeliveryMetadata({
      invoice: params.invoice,
      locale,
      filename: model.filename,
      extra: {
        trigger_source: params.channel === "print" ? "print-page" : "pdf-route",
      },
    }),
    createdBy: params.actorId,
  });

  if (params.channel === "print") {
    await deps.updateInvoiceOutputTimestamps({
      tenantId: params.tenantId,
      invoiceId: params.invoice.id,
      lastPrintedAt: timestamp,
    });
  }
}

export async function deliverInvoiceByEmail(
  deps: DeliveryDependencies,
  params: InvoiceDeliveryInput & {
    from: string;
    replyTo?: string | null;
    recipientEmail?: string | null;
    locale?: Locale;
  },
) {
  const locale = getDocumentLocale({
    invoice: params.invoice,
    locale: params.locale,
  });
  const model = buildInvoiceDocumentModel({
    invoice: params.invoice,
    lines: params.lines,
  });
  const recipient =
    params.recipientEmail?.trim() ||
    params.invoice.customer?.email?.trim() ||
    getSnapshotCustomerEmail(params.invoice) ||
    params.invoice.email_recipient_snapshot?.trim() ||
    null;

  if (!recipient) {
    throw new Error("missing-customer-email");
  }

  if (!isValidEmail(recipient)) {
    throw new Error("invalid-recipient-email");
  }

  const pdf = buildInvoicePdf({
    invoice: params.invoice,
    lines: params.lines,
  });
  const issueDate = formatInvoiceDocumentDate(model.issueDate, locale);
  const dueDate = formatInvoiceDocumentDate(model.dueDate, locale);
  const total = formatInvoiceDocumentMoney(model.total, model.currencyCode, locale);
  const emailTemplate = buildInvoiceEmailTemplate({
    model: {
      ...model,
      locale,
    },
    issueDate,
    dueDate,
    total,
  });

  await deps.logDelivery({
    tenantId: params.tenantId,
    documentId: params.invoice.id,
    channel: "email",
    status: "pending",
    recipient,
    provider: "resend",
    localeCode: locale,
    metadata: buildDeliveryMetadata({
      invoice: params.invoice,
      locale,
      filename: model.filename,
      templateKey: emailTemplate.templateKey,
    }),
    createdBy: params.actorId,
  });

  try {
    const result = await deps.sendEmail({
      from: params.from,
      to: [recipient],
      subject: emailTemplate.subject,
      html: emailTemplate.html,
      text: emailTemplate.text,
      replyTo: params.replyTo ? [params.replyTo] : undefined,
      attachments: [
        {
          filename: model.filename,
          content: pdf.toString("base64"),
        },
      ],
    });

    const timestamp = new Date().toISOString();
    await deps.logDelivery({
      tenantId: params.tenantId,
      documentId: params.invoice.id,
      channel: "email",
      status: "sent",
      recipient,
      provider: "resend",
      providerReference: result.id,
      localeCode: locale,
      metadata: buildDeliveryMetadata({
        invoice: params.invoice,
        locale,
        filename: model.filename,
        templateKey: emailTemplate.templateKey,
      }),
      createdBy: params.actorId,
    });

    await deps.updateInvoiceOutputTimestamps({
      tenantId: params.tenantId,
      invoiceId: params.invoice.id,
      lastEmailedAt: timestamp,
      sentAt: params.invoice.sent_at ?? timestamp,
      emailRecipientSnapshot: recipient,
      markIssuedAsSent: true,
    });

    return {
      recipient,
      providerReference: result.id,
    };
  } catch (error) {
    await deps.logDelivery({
      tenantId: params.tenantId,
      documentId: params.invoice.id,
      channel: "email",
      status: "failed",
      recipient,
      provider: "resend",
      errorMessage: error instanceof Error ? error.message : "email-send-failed",
      localeCode: locale,
      metadata: buildDeliveryMetadata({
        invoice: params.invoice,
        locale,
        filename: model.filename,
        templateKey: emailTemplate.templateKey,
      }),
      createdBy: params.actorId,
    });
    throw error;
  }
}
