"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { duplicateInvoiceAction } from "@/features/invoices/actions/invoice-actions";
import { InvoiceEmailDialog } from "@/features/invoices/components/invoice-email-dialog";
import type { Locale } from "@/lib/i18n";
import { buildLocalePath } from "@/lib/auth/paths";
import { Button } from "@/components/ui/button";

type InvoiceQuickActionsProps = {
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
  canRecordPayment: boolean;
  canDeliver: boolean;
  canManageEmail: boolean;
};

export function InvoiceQuickActions({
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
  canRecordPayment,
  canDeliver,
  canManageEmail,
}: InvoiceQuickActionsProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Invoices.list");
  const common = useTranslations("Invoices.common");
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        href={buildLocalePath(locale, `/sales/invoices/${invoiceId}`)}
        className="text-sm font-medium text-[var(--primary)]"
      >
        {t("actions.open")}
      </Link>
      <Button
        type="button"
        variant="ghost"
        className="h-auto px-0 py-0 text-sm font-medium"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            setServerMessage(null);
            const result = await duplicateInvoiceAction({ locale, tenantId, invoiceId });
            if (result?.status === "error") {
              setServerMessage(result.message);
            }
          })
        }
      >
        {isPending ? t("actions.duplicating") : t("actions.duplicate")}
      </Button>
      {canRecordPayment ? (
        <Link
          href={buildLocalePath(locale, `/sales/invoices/${invoiceId}#record-payment`)}
          className="text-sm font-medium text-[var(--primary)]"
        >
          {t("actions.recordPayment")}
        </Link>
      ) : null}
      {canRecordPayment ? (
        <Link
          href={buildLocalePath(locale, `/sales/invoices/${invoiceId}#send-reminder`)}
          className="text-sm font-medium text-[var(--primary)]"
        >
          {t("actions.send")}
        </Link>
      ) : null}
      {canDeliver ? (
        <Link
          href={buildLocalePath(locale, `/sales/invoices/${invoiceId}/print`)}
          className="text-sm font-medium text-[var(--primary)]"
        >
          {t("actions.print")}
        </Link>
      ) : null}
      {canDeliver ? (
        <Link
          href={buildLocalePath(locale, `/sales/invoices/${invoiceId}/pdf`)}
          className="text-sm font-medium text-[var(--primary)]"
        >
          {t("actions.downloadPdf")}
        </Link>
      ) : null}
      {canDeliver ? (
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
          mode={lastEmailedAt ? "resend" : "send"}
          triggerVariant="ghost"
          triggerSize="sm"
          triggerClassName="h-auto px-0 py-0 text-sm font-medium"
        />
      ) : null}
      {serverMessage ? <p className="basis-full text-sm text-[var(--danger)]">{common(`messages.${serverMessage}`)}</p> : null}
    </div>
  );
}
