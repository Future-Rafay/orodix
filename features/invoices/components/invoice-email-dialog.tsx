"use client";

import { useMemo, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";

import { buildInvoiceEmailSubject, getInvoiceEmailLocaleMessages } from "@/emails/invoice-sent";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import { sendInvoiceEmailAction } from "@/features/invoices/actions/invoice-output-actions";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Locale } from "@/lib/i18n";

type InvoiceEmailDialogProps = {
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
  mode: "send" | "resend";
  triggerVariant?: "secondary" | "ghost" | "outline";
  triggerSize?: "sm" | "default";
  triggerClassName?: string;
  canManageEmail: boolean;
  /** For opening from a menu: start open, render no trigger, and report closing. */
  defaultOpen?: boolean;
  hideTrigger?: boolean;
  onOpenChange?: (open: boolean) => void;
};

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function InvoiceEmailDialog({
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
  mode,
  triggerVariant = "secondary",
  triggerSize = "sm",
  triggerClassName,
  canManageEmail,
  defaultOpen = false,
  hideTrigger = false,
  onOpenChange,
}: InvoiceEmailDialogProps) {
  const uiLocale = useLocale() as Locale;
  const t = useTranslations("Invoices.deliveryDialog");
  const common = useTranslations("Invoices.common");
  const list = useTranslations("Invoices.list");
  const [open, setOpen] = useState(defaultOpen);
  const [recipient, setRecipient] = useState(defaultRecipient ?? "");
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; key: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const resolvedRecipient = recipient.trim();
  const recipientError =
    resolvedRecipient.length === 0
      ? t("recipientRequired")
      : !isValidEmail(resolvedRecipient)
        ? t("recipientInvalid")
        : null;

  const preview = useMemo(() => {
    const copy = getInvoiceEmailLocaleMessages(documentLocale);
    const subject = buildInvoiceEmailSubject({
      locale: documentLocale,
      invoiceNumber,
      companyName,
    });
    const totalLabel = formatCurrency(totalAmount, documentLocale, currencyCode);
    const issueLabel = formatDate(issueDate, documentLocale);
    const dueLabel = formatDate(dueDate, documentLocale);
    const effectiveCustomerName = customerName === "-" ? companyName : customerName;

    return {
      subject,
      message: [
        copy.greeting(effectiveCustomerName),
        copy.intro,
        `${copy.issueDate}: ${issueLabel}`,
        `${copy.dueDate}: ${dueLabel}`,
        `${copy.total}: ${totalLabel}`,
        paymentTermsName ? `${copy.paymentTerms}: ${paymentTermsName}` : null,
        "",
        copy.closing(companyName),
      ]
        .filter(Boolean)
        .join("\n"),
    };
  }, [companyName, currencyCode, customerName, documentLocale, dueDate, invoiceNumber, issueDate, paymentTermsName, totalAmount]);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    onOpenChange?.(nextOpen);
    if (nextOpen) {
      setRecipient(defaultRecipient ?? "");
      setFeedback(null);
    }
  }

  return (
    <>
      {hideTrigger ? null : (
        <Button
          type="button"
          variant={triggerVariant}
          size={triggerSize}
          className={triggerClassName}
          disabled={!canManageEmail}
          onClick={() => handleOpenChange(true)}
        >
          {mode === "resend" ? list("actions.resendEmail") : list("actions.sendEmail")}
        </Button>
      )}
      <Modal
        open={open}
        onClose={() => handleOpenChange(false)}
        title={mode === "resend" ? t("resendTitle") : t("sendTitle")}
        description={mode === "resend" ? t("resendDescription") : t("sendDescription")}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--foreground)]" htmlFor={`recipient-${invoiceId}-${mode}`}>
              {t("recipientLabel")}
            </label>
            <Input
              id={`recipient-${invoiceId}-${mode}`}
              type="email"
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
              placeholder={t("recipientPlaceholder")}
            />
            <p className="text-xs text-[var(--muted-foreground)]">{t("recipientHint")}</p>
            {recipientError ? <p className="text-sm text-[var(--danger)]">{recipientError}</p> : null}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border bg-[var(--muted)] p-4">
              <div className="text-xs font-medium uppercase tracking-wide text-[var(--muted-foreground)]">{t("localeLabel")}</div>
              <div className="mt-1 text-sm font-medium">{documentLocale.toUpperCase()}</div>
            </div>
            <div className="rounded-2xl border bg-[var(--muted)] p-4">
              <div className="text-xs font-medium uppercase tracking-wide text-[var(--muted-foreground)]">{t("lastSentLabel")}</div>
              <div className="mt-1 text-sm font-medium">{lastEmailedAt ? formatDate(lastEmailedAt, uiLocale) : t("neverSent")}</div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--foreground)]">{t("subjectLabel")}</label>
            <Input value={preview.subject} readOnly />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--foreground)]">{t("messageLabel")}</label>
            <Textarea value={preview.message} readOnly className="min-h-40" />
          </div>

          {feedback ? (
            <p className={`text-sm ${feedback.tone === "success" ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
              {common(`messages.${feedback.key}`)}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button
              type="button"
              disabled={Boolean(recipientError) || isPending || !canManageEmail}
              onClick={() =>
                startTransition(async () => {
                  setFeedback(null);
                  const result = await sendInvoiceEmailAction({
                    locale: uiLocale,
                    tenantId,
                    invoiceId,
                    recipientEmail: resolvedRecipient,
                  });
                  if (result.status === "success") {
                    setFeedback({ tone: "success", key: "email-sent" });
                  } else {
                    setFeedback({ tone: "error", key: result.message });
                  }
                })
              }
            >
              {mode === "resend" ? t("resendAction") : t("sendAction")}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
