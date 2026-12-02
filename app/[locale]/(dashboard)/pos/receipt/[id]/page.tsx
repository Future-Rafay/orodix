import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReceiptPrintActions } from "@/features/pos/components/receipt-print-actions";
import { getPosSaleMetadata } from "@/features/pos/server/repository";
import { getInvoiceById } from "@/features/invoices/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { formatCurrency } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type PosReceiptPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

type ReceiptPayload = {
  document_number?: string;
  issued_at?: string;
  company?: {
    name?: string;
    email?: string | null;
    phone?: string | null;
    website?: string | null;
    address?: {
      line1?: string | null;
      line2?: string | null;
      city?: string | null;
      postalCode?: string | null;
      country?: string | null;
    };
  };
  branch?: {
    name?: string;
    code?: string | null;
    address?: {
      line1?: string | null;
      line2?: string | null;
      city?: string | null;
      postalCode?: string | null;
      country?: string | null;
    };
    contact?: { email?: string | null; phone?: string | null };
  };
  terminal?: { name?: string; code?: string };
  cashier?: { email?: string | null; userId?: string };
  customer?: { displayName?: string } | null;
  lines?: Array<{
    description: string;
    quantity: number;
    unit_price: number;
    line_discount_amount?: number;
    line_tax_amount?: number;
    line_total: number;
  }>;
  payments?: Array<{
    payment_method?: string;
    method?: string;
    amount?: number;
    tenderedAmount?: number;
    tendered_amount?: number;
  }>;
  taxSummary?: Record<string, number>;
  totals?: {
    total?: number;
    tax?: number;
    subtotal?: number;
    discount?: number;
    paid?: number;
    changeDue?: number;
    change_due?: number;
  };
  labels?: Record<string, string>;
  footerText?: string;
};

export default async function PosReceiptPage({ params }: PosReceiptPageProps) {
  const { locale: localeParam = "en", id } = (await params) ?? {};
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("POS.receipt");
  const tenantContext = await requireCurrentTenantContext(locale);
  const [invoice, metadata] = await Promise.all([
    getInvoiceById(tenantContext.currentTenant.id, id),
    getPosSaleMetadata(tenantContext.currentTenant.id, id),
  ]);

  if (!invoice || !metadata) notFound();

  const payload = metadata.payload as ReceiptPayload;
  const branchAddress = [
    payload.branch?.address?.line1,
    payload.branch?.address?.line2,
    [payload.branch?.address?.postalCode, payload.branch?.address?.city]
      .filter(Boolean)
      .join(" "),
    payload.branch?.address?.country,
  ].filter(Boolean);
  const tenderedAmount =
    payload.payments?.[0]?.tenderedAmount ??
    payload.payments?.[0]?.tendered_amount ??
    payload.totals?.paid ??
    0;

  return (
    <div className="space-y-6 print:bg-white">
      <style>{`
        :root { --pos-receipt-width: 80mm; }
        @media print {
          body { background: white !important; }
          header, nav, aside, .print\\:hidden, [data-app-chrome="true"] { display: none !important; }
          .thermal-receipt {
            width: var(--pos-receipt-width) !important;
            max-width: var(--pos-receipt-width) !important;
            border: 0 !important;
            box-shadow: none !important;
            margin: 0 !important;
          }
          @page { size: var(--pos-receipt-width) auto; margin: 4mm; }
        }
      `}</style>
      <PageHeader
        title={payload.document_number || invoice.document_number || t("title")}
        description={t("description")}
        action={
          <ReceiptPrintActions
            locale={locale}
            tenantId={tenantContext.currentTenant.id}
            salesDocumentId={id}
          />
        }
      />

      <Card className="thermal-receipt mx-auto max-w-xl border-white/70 bg-white">
        <CardHeader>
          <CardTitle className="text-center text-2xl">
            {payload.labels?.receipt_title || t("title")}
          </CardTitle>
          <div className="space-y-0.5 text-center text-xs text-[var(--muted-foreground)]">
            <div>{payload.company?.name || tenantContext.currentTenant.name}</div>
            <div>{payload.branch?.name}</div>
            {branchAddress.map((line) => (
              <div key={line}>{line}</div>
            ))}
            <div>
              {[payload.branch?.contact?.phone, payload.branch?.contact?.email]
                .filter(Boolean)
                .join(" / ")}
            </div>
            <div>{payload.document_number || invoice.document_number}</div>
            <div>
              {payload.issued_at
                ? new Date(String(payload.issued_at)).toLocaleString()
                : invoice.issue_date}
            </div>
            <div>
              {[payload.terminal?.name, payload.cashier?.email]
                .filter(Boolean)
                .join(" / ")}
            </div>
            {payload.customer?.displayName ? (
              <div>{payload.customer.displayName}</div>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          {(payload.lines ?? []).map((line, index) => (
            <div
              key={`${line.description}-${index}`}
              className="flex items-start justify-between gap-4 border-b border-dashed pb-3"
            >
              <div>
                <div className="font-medium">{line.description}</div>
                <div className="text-[var(--muted-foreground)]">
                  {line.quantity} x{" "}
                  {formatCurrency(
                    Number(line.unit_price),
                    locale,
                    invoice.currency_code,
                  )}
                </div>
                {Number(line.line_discount_amount ?? 0) > 0 ? (
                  <div className="text-xs text-[var(--muted-foreground)]">
                    -{" "}
                    {formatCurrency(
                      Number(line.line_discount_amount),
                      locale,
                      invoice.currency_code,
                    )}
                  </div>
                ) : null}
              </div>
              <div className="font-medium">
                {formatCurrency(
                  Number(line.line_total),
                  locale,
                  invoice.currency_code,
                )}
              </div>
            </div>
          ))}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between">
              <span>{payload.labels?.subtotal || t("subtotal")}</span>
              <span>
                {formatCurrency(
                  Number(payload.totals?.subtotal ?? 0),
                  locale,
                  invoice.currency_code,
                )}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>{t("discount")}</span>
              <span>
                {formatCurrency(
                  Number(payload.totals?.discount ?? 0),
                  locale,
                  invoice.currency_code,
                )}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>{payload.labels?.tax || t("tax")}</span>
              <span>
                {formatCurrency(
                  Number(payload.totals?.tax ?? 0),
                  locale,
                  invoice.currency_code,
                )}
              </span>
            </div>
            {Object.entries(payload.taxSummary ?? {}).map(([rate, amount]) => (
              <div
                key={rate}
                className="flex items-center justify-between text-xs text-[var(--muted-foreground)]"
              >
                <span>{rate}</span>
                <span>{formatCurrency(Number(amount), locale, invoice.currency_code)}</span>
              </div>
            ))}
            <div className="flex items-center justify-between text-lg font-semibold">
              <span>{payload.labels?.total || t("total")}</span>
              <span>
                {formatCurrency(
                  Number(payload.totals?.total ?? 0),
                  locale,
                  invoice.currency_code,
                )}
              </span>
            </div>
            {(payload.payments ?? []).map((payment, index) => (
              <div key={index} className="flex items-center justify-between">
                <span>{payload.labels?.payment || t("payment")}</span>
                <span>
                  {payment.payment_method || payment.method || "payment"} /{" "}
                  {formatCurrency(
                    Number(payment.amount ?? 0),
                    locale,
                    invoice.currency_code,
                  )}
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between">
              <span>{t("amountTendered")}</span>
              <span>
                {formatCurrency(Number(tenderedAmount), locale, invoice.currency_code)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>{payload.labels?.change_due || t("changeDue")}</span>
              <span>
                {formatCurrency(
                  Number(payload.totals?.changeDue ?? payload.totals?.change_due ?? 0),
                  locale,
                  invoice.currency_code,
                )}
              </span>
            </div>
            <div className="pt-4 text-center text-xs text-[var(--muted-foreground)]">
              {payload.footerText ?? ""}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
