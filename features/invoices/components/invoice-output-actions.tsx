"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

import { InvoiceEmailDialog } from "@/features/invoices/components/invoice-email-dialog";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";

type InvoiceOutputActionsProps = {
  tenantId: string;
  invoiceId: string;
  invoiceNumber: string;
  companyName: string;
  customerName: string;
  documentLocale: Locale;
  issueDate: string;
  dueDate: string;
  totalAmount: number;
  currencyCode: string;
  paymentTermsName?: string | null;
  defaultRecipient?: string | null;
  lastEmailedAt?: string | null;
  canManageEmail: boolean;
};

export function InvoiceOutputActions({
  tenantId,
  invoiceId,
  invoiceNumber,
  companyName,
  customerName,
  documentLocale,
  issueDate,
  dueDate,
  totalAmount,
  currencyCode,
  paymentTermsName,
  defaultRecipient,
  lastEmailedAt,
  canManageEmail,
}: InvoiceOutputActionsProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Invoices.list");

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        href={buildLocalePath(locale, `/sales/invoices/${invoiceId}/print`)}
        className="inline-flex h-9 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm font-medium"
      >
        {t("actions.print")}
      </Link>
      <Link
        href={buildLocalePath(locale, `/sales/invoices/${invoiceId}/pdf`)}
        className="inline-flex h-9 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-white px-3 text-sm font-medium"
      >
        {t("actions.downloadPdf")}
      </Link>
      <InvoiceEmailDialog
        tenantId={tenantId}
        invoiceId={invoiceId}
        invoiceNumber={invoiceNumber}
        companyName={companyName}
        customerName={customerName}
        documentLocale={documentLocale}
        issueDate={issueDate}
        dueDate={dueDate}
        totalAmount={totalAmount}
        currencyCode={currencyCode}
        paymentTermsName={paymentTermsName}
        defaultRecipient={defaultRecipient}
        lastEmailedAt={lastEmailedAt}
        canManageEmail={canManageEmail}
      mode="send"
      />
      {lastEmailedAt ? (
        <InvoiceEmailDialog
          tenantId={tenantId}
          invoiceId={invoiceId}
          invoiceNumber={invoiceNumber}
          companyName={companyName}
          customerName={customerName}
          documentLocale={documentLocale}
          issueDate={issueDate}
          dueDate={dueDate}
          totalAmount={totalAmount}
          currencyCode={currencyCode}
          paymentTermsName={paymentTermsName}
          defaultRecipient={defaultRecipient}
          lastEmailedAt={lastEmailedAt}
          canManageEmail={canManageEmail}
          mode="resend"
          triggerVariant="outline"
        />
      ) : null}
    </div>
  );
}
