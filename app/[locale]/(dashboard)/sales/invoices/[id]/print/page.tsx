import { notFound } from "next/navigation";

import { PrintButton } from "@/components/invoices/print-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buildInvoiceDocumentModel, formatInvoiceDocumentDate, formatInvoiceDocumentMoney } from "@/features/invoices/server/document-rendering";
import { getInvoiceDeliveryContext, getInvoiceLines } from "@/features/invoices/server/repository";
import { logInvoiceOutputEvent } from "@/features/invoices/server/output";
import { logDocumentDelivery, updateInvoiceOutputTimestamps } from "@/features/invoices/server/output-repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type InvoicePrintPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function InvoicePrintPage({ params }: InvoicePrintPageProps) {
  const { locale: localeParam = "en", id } = (await params) ?? {};
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const tenantContext = await requireCurrentTenantContext(locale);
  const [invoice, lines] = await Promise.all([
    getInvoiceDeliveryContext(tenantContext.currentTenant.id, id),
    getInvoiceLines(tenantContext.currentTenant.id, id),
  ]);

  if (!invoice) {
    notFound();
  }

  if (invoice.status === "draft") {
    notFound();
  }

  const model = buildInvoiceDocumentModel({
    invoice,
    lines,
  });

  await logInvoiceOutputEvent(
    {
      logDelivery: logDocumentDelivery,
      updateInvoiceOutputTimestamps,
    },
    {
      tenantId: tenantContext.currentTenant.id,
      invoice,
      lines,
      actorId: tenantContext.currentUserId,
      channel: "print",
    },
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 print:max-w-none print:px-0 print:py-0">
      <div className="no-print flex justify-end">
        <PrintButton label={model.labels.print} />
      </div>
      <Card className="rounded-none border-white/70 bg-white">
        <CardHeader>
          <CardTitle className="text-3xl">
            {model.labels.document_title} {model.documentNumberLabel}
            {model.isDraft ? " (DRAFT)" : ""}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="text-sm text-[var(--muted-foreground)]">{model.labels.customer}</p>
              <p className="font-medium">{model.customerName}</p>
              {model.customerEmail ? <p className="text-sm text-[var(--muted-foreground)]">{model.customerEmail}</p> : null}
            </div>
            <div className="text-right">
              <p>{formatInvoiceDocumentDate(model.issueDate, model.locale)}</p>
              <p className="text-sm text-[var(--muted-foreground)]">
                {model.labels.due_date} {formatInvoiceDocumentDate(model.dueDate, model.locale)}
              </p>
              {model.referenceNumber ? (
                <p className="text-sm text-[var(--muted-foreground)]">
                  {model.labels.reference_number} {model.referenceNumber}
                </p>
              ) : null}
            </div>
          </div>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b">
                <th className="py-2 text-left">{model.labels.description}</th>
                <th className="py-2 text-right">{model.labels.quantity}</th>
                <th className="py-2 text-right">{model.labels.unit_price}</th>
                <th className="py-2 text-right">{model.labels.line_total}</th>
              </tr>
            </thead>
            <tbody>
              {model.lines.map((line, index) => (
                <tr key={`${model.documentNumberLabel}-${index}`} className="border-b border-[var(--border)]">
                  <td className="py-2">{line.description}</td>
                  <td className="py-2 text-right">{line.quantity.toFixed(2)}</td>
                  <td className="py-2 text-right">{formatInvoiceDocumentMoney(line.unitPrice, model.currencyCode, model.locale)}</td>
                  <td className="py-2 text-right">{formatInvoiceDocumentMoney(line.lineTotal, model.currencyCode, model.locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="ml-auto max-w-sm space-y-2 text-sm">
            <div className="flex justify-between"><span>{model.labels.subtotal}</span><span>{formatInvoiceDocumentMoney(model.subtotal, model.currencyCode, model.locale)}</span></div>
            <div className="flex justify-between"><span>{model.labels.tax}</span><span>{formatInvoiceDocumentMoney(model.tax, model.currencyCode, model.locale)}</span></div>
            <div className="flex justify-between font-semibold"><span>{model.labels.total}</span><span>{formatInvoiceDocumentMoney(model.total, model.currencyCode, model.locale)}</span></div>
            <div className="flex justify-between"><span>{model.labels.paid}</span><span>{formatInvoiceDocumentMoney(model.paid, model.currencyCode, model.locale)}</span></div>
            <div className="flex justify-between"><span>{model.labels.balance}</span><span>{formatInvoiceDocumentMoney(model.balance, model.currencyCode, model.locale)}</span></div>
          </div>
          {model.taxSummary.length > 0 ? (
            <div className="space-y-2 text-sm">
              <h2 className="font-medium">{model.labels.tax_summary}</h2>
              {model.taxSummary.map((entry, index) => (
                <div key={`${entry.taxName}-${index}`} className="flex justify-between">
                  <span>{entry.taxName}</span>
                  <span>{formatInvoiceDocumentMoney(entry.taxAmount, model.currencyCode, model.locale)}</span>
                </div>
              ))}
            </div>
          ) : null}
          {model.customerNote ? (
            <div className="space-y-2 text-sm">
              <h2 className="font-medium">{model.labels.notes}</h2>
              <p>{model.customerNote}</p>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
