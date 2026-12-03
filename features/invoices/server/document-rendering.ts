import type { InvoiceLineRecord, InvoiceRecord } from "@/features/invoices/types";
import type { Locale } from "@/lib/i18n";

type DeliveryContextInvoice = InvoiceRecord & {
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

type SnapshotLabels = Partial<{
  document_title: string;
  issue_date: string;
  due_date: string;
  customer: string;
  reference_number: string;
  description: string;
  quantity: string;
  unit_price: string;
  total: string;
  subtotal: string;
  tax: string;
  paid: string;
  balance: string;
  payment_terms: string;
  notes: string;
  tax_summary: string;
  line_total: string;
  print: string;
}>;

type InvoiceSnapshotLine = {
  description?: string | null;
  quantity?: number | null;
  unitSnapshot?: string | null;
  unitPrice?: number | null;
  lineSubtotal?: number | null;
  lineTaxAmount?: number | null;
  lineTotal?: number | null;
  taxRate?: number | null;
  taxName?: string | null;
};

type InvoiceSnapshot = Partial<{
  locale: Locale;
  locale_code: Locale;
  templateVersion: string;
  issueDate: string;
  dueDate: string;
  referenceNumber: string | null;
  customerNote: string | null;
  tenant: {
    name?: string | null;
    slug?: string | null;
  };
  branch: {
    name?: string | null;
    code?: string | null;
  };
  customer: {
    displayName?: string | null;
    legalName?: string | null;
    email?: string | null;
  };
  paymentTerms: {
    name?: string | null;
    daysDue?: number | null;
  };
  labels: SnapshotLabels;
  lines: InvoiceSnapshotLine[];
  totals: {
    subtotal?: number | null;
    tax?: number | null;
    total?: number | null;
    paid?: number | null;
    balance?: number | null;
  };
  tax_summary: Array<{
    lineNo?: number | null;
    taxRate?: number | null;
    taxName?: string | null;
    taxAmount?: number | null;
  }>;
}>;

export type InvoiceDocumentLine = {
  description: string;
  quantity: number;
  unitSnapshot: string;
  unitPrice: number;
  lineSubtotal: number;
  lineTaxAmount: number;
  lineTotal: number;
  taxRate: number;
  taxName: string;
};

export type InvoiceDocumentModel = {
  locale: Locale;
  templateVersion: string;
  isDraft: boolean;
  filename: string;
  documentNumberLabel: string;
  companyName: string;
  branchName: string;
  branchCode: string | null;
  customerName: string;
  customerEmail: string | null;
  issueDate: string;
  dueDate: string;
  referenceNumber: string | null;
  customerNote: string | null;
  paymentTermsName: string | null;
  currencyCode: string;
  labels: Required<SnapshotLabels>;
  subtotal: number;
  tax: number;
  total: number;
  paid: number;
  balance: number;
  lines: InvoiceDocumentLine[];
  taxSummary: Array<{ taxName: string; taxRate: number; taxAmount: number }>;
};

const defaultLabels: Record<Locale, Required<SnapshotLabels>> = {
  en: {
    document_title: "Invoice",
    issue_date: "Issue date",
    due_date: "Due date",
    customer: "Customer",
    reference_number: "Reference number",
    description: "Description",
    quantity: "Quantity",
    unit_price: "Unit price",
    total: "Total",
    subtotal: "Subtotal",
    tax: "Tax",
    paid: "Paid",
    balance: "Balance",
    payment_terms: "Payment terms",
    notes: "Notes",
    tax_summary: "Tax summary",
    line_total: "Line total",
    print: "Print",
  },
  de: {
    document_title: "Rechnung",
    issue_date: "Rechnungsdatum",
    due_date: "Fälligkeitsdatum",
    customer: "Kunde",
    reference_number: "Referenznummer",
    description: "Beschreibung",
    quantity: "Menge",
    unit_price: "Einzelpreis",
    total: "Gesamt",
    subtotal: "Zwischensumme",
    tax: "Steuer",
    paid: "Bezahlt",
    balance: "Offen",
    payment_terms: "Zahlungsbedingung",
    notes: "Hinweise",
    tax_summary: "Steuerübersicht",
    line_total: "Zeilensumme",
    print: "Drucken",
  },
  fr: {
    document_title: "Facture",
    issue_date: "Date d'émission",
    due_date: "Date d'échéance",
    customer: "Client",
    reference_number: "Numéro de référence",
    description: "Description",
    quantity: "Quantité",
    unit_price: "Prix unitaire",
    total: "Total",
    subtotal: "Sous-total",
    tax: "Taxe",
    paid: "Payé",
    balance: "Solde",
    payment_terms: "Conditions de paiement",
    notes: "Notes",
    tax_summary: "Résumé des taxes",
    line_total: "Total ligne",
    print: "Imprimer",
  },
};

function escapePdfText(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function buildPdfObject(id: number, content: string) {
  return `${id} 0 obj\n${content}\nendobj\n`;
}

function asSnapshot(snapshot: Record<string, unknown> | null): InvoiceSnapshot {
  return (snapshot ?? {}) as InvoiceSnapshot;
}

function asLocale(value: unknown): Locale {
  if (value === "de" || value === "fr") {
    return value;
  }
  return "en";
}

function isIssuedDocument(invoice: DeliveryContextInvoice) {
  return invoice.status !== "draft";
}

function formatDateValue(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

function formatMoney(value: number, currencyCode: string, locale: Locale) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function buildInvoiceDocumentModel(params: {
  invoice: DeliveryContextInvoice;
  lines: InvoiceLineRecord[];
}): InvoiceDocumentModel {
  const snapshot = asSnapshot(params.invoice.snapshot_data);
  const locale = asLocale(snapshot.locale_code ?? snapshot.locale ?? params.invoice.document_locale);
  const issued = isIssuedDocument(params.invoice);
  const labels = {
    ...defaultLabels[locale],
    ...(snapshot.labels ?? {}),
  };

  const lines = params.lines.map((line, index) => {
    const lineSnapshot = ((line.line_snapshot ?? snapshot.lines?.[index]) ?? {}) as InvoiceSnapshotLine;
    return {
      description: lineSnapshot?.description ?? line.description,
      quantity: Number(lineSnapshot?.quantity ?? line.quantity ?? 0),
      unitSnapshot: lineSnapshot?.unitSnapshot ?? line.unit_snapshot ?? "",
      unitPrice: Number(lineSnapshot?.unitPrice ?? line.unit_price ?? 0),
      lineSubtotal: Number(lineSnapshot?.lineSubtotal ?? line.line_subtotal ?? 0),
      lineTaxAmount: Number(lineSnapshot?.lineTaxAmount ?? line.line_tax_amount ?? 0),
      lineTotal: Number(lineSnapshot?.lineTotal ?? line.line_total ?? 0),
      taxRate: Number(lineSnapshot?.taxRate ?? line.tax_rate ?? 0),
      taxName: lineSnapshot?.taxName ?? `${Number(lineSnapshot?.taxRate ?? line.tax_rate ?? 0).toFixed(2)}%`,
    };
  });

  const taxEntries = snapshot.tax_summary?.length
    ? snapshot.tax_summary.map((entry) => ({
        taxName: entry.taxName ?? `${Number(entry.taxRate ?? 0).toFixed(2)}%`,
        taxRate: Number(entry.taxRate ?? 0),
        taxAmount: Number(entry.taxAmount ?? 0),
      }))
    : lines.map((line) => ({
        taxName: line.taxName,
        taxRate: line.taxRate,
        taxAmount: line.lineTaxAmount,
      }));
  // The snapshot stores one entry per line; the document shows one row per tax rate.
  const taxGroups = new Map<string, { taxName: string; taxRate: number; taxAmount: number }>();
  for (const entry of taxEntries) {
    const key = `${entry.taxName}|${entry.taxRate}`;
    const group = taxGroups.get(key);
    if (group) group.taxAmount = Math.round((group.taxAmount + entry.taxAmount) * 100) / 100;
    else taxGroups.set(key, { ...entry });
  }
  const taxSummary = [...taxGroups.values()];

  const customerName =
    snapshot.customer?.legalName ??
    snapshot.customer?.displayName ??
    (issued ? null : (params.invoice.customer?.legal_name ?? params.invoice.customer?.display_name)) ??
    "-";

  const documentNumber = params.invoice.document_number ?? params.invoice.id;

  return {
    locale,
    templateVersion: snapshot.templateVersion ?? "v1",
    isDraft: params.invoice.status === "draft",
    filename: `${documentNumber}.pdf`,
    documentNumberLabel: documentNumber,
    companyName: snapshot.tenant?.name ?? (issued ? "-" : "Orodix"),
    branchName: snapshot.branch?.name ?? (issued ? "-" : (params.invoice.branch?.name ?? "-")),
    branchCode: snapshot.branch?.code ?? (issued ? null : (params.invoice.branch?.code ?? null)),
    customerName,
    customerEmail: snapshot.customer?.email ?? (issued ? null : (params.invoice.customer?.email ?? null)),
    issueDate: snapshot.issueDate ?? params.invoice.issue_date,
    dueDate: snapshot.dueDate ?? params.invoice.due_date,
    referenceNumber: snapshot.referenceNumber ?? params.invoice.reference_number ?? null,
    customerNote: snapshot.customerNote ?? params.invoice.customer_note ?? null,
    paymentTermsName: snapshot.paymentTerms?.name ?? null,
    currencyCode: params.invoice.currency_code,
    labels,
    subtotal: Number(snapshot.totals?.subtotal ?? params.invoice.subtotal_amount ?? 0),
    tax: Number(snapshot.totals?.tax ?? params.invoice.tax_amount ?? 0),
    total: Number(snapshot.totals?.total ?? params.invoice.total_amount ?? 0),
    // Payments arrive after issue, so paid/balance come from the live invoice, not the issue-time snapshot.
    paid: Number(params.invoice.paid_amount ?? snapshot.totals?.paid ?? 0),
    balance: Number(params.invoice.balance_amount ?? snapshot.totals?.balance ?? 0),
    lines,
    taxSummary,
  };
}

export function buildInvoicePdf(params: {
  invoice: DeliveryContextInvoice;
  lines: InvoiceLineRecord[];
}) {
  const model = buildInvoiceDocumentModel(params);
  const rows = [
    `${model.labels.document_title} ${model.documentNumberLabel}${model.isDraft ? " (DRAFT)" : ""}`,
    `${model.labels.customer}: ${model.customerName}`,
    `${model.labels.issue_date}: ${formatDateValue(model.issueDate, model.locale)}`,
    `${model.labels.due_date}: ${formatDateValue(model.dueDate, model.locale)}`,
    ...(model.referenceNumber ? [`${model.labels.reference_number}: ${model.referenceNumber}`] : []),
    ...model.lines.map(
      (line) =>
        `${line.description} | ${model.labels.quantity.toLowerCase()} ${line.quantity.toFixed(2)} | ${model.labels.unit_price.toLowerCase()} ${formatMoney(line.unitPrice, model.currencyCode, model.locale)} | ${model.labels.line_total.toLowerCase()} ${formatMoney(line.lineTotal, model.currencyCode, model.locale)}`,
    ),
    `${model.labels.subtotal}: ${formatMoney(model.subtotal, model.currencyCode, model.locale)}`,
    `${model.labels.tax}: ${formatMoney(model.tax, model.currencyCode, model.locale)}`,
    `${model.labels.total}: ${formatMoney(model.total, model.currencyCode, model.locale)}`,
    `${model.labels.paid}: ${formatMoney(model.paid, model.currencyCode, model.locale)}`,
    `${model.labels.balance}: ${formatMoney(model.balance, model.currencyCode, model.locale)}`,
  ];

  let y = 760;
  const streamLines = ["BT", "/F1 12 Tf"];
  for (const row of rows.slice(0, 34)) {
    streamLines.push(`1 0 0 1 50 ${y} Tm (${escapePdfText(row)}) Tj`);
    y -= 20;
  }
  streamLines.push("ET");
  const stream = streamLines.join("\n");

  const objects = [
    buildPdfObject(1, "<< /Type /Catalog /Pages 2 0 R >>"),
    buildPdfObject(2, "<< /Type /Pages /Count 1 /Kids [3 0 R] >>"),
    buildPdfObject(3, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>"),
    buildPdfObject(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"),
    buildPdfObject(5, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`),
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const object of objects) {
    offsets.push(pdf.length);
    pdf += object;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let index = 1; index < offsets.length; index += 1) {
    pdf += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return Buffer.from(pdf, "binary");
}

export function formatInvoiceDocumentDate(value: string, locale: Locale) {
  return formatDateValue(value, locale);
}

export function formatInvoiceDocumentMoney(value: number, currencyCode: string, locale: Locale) {
  return formatMoney(value, currencyCode, locale);
}
