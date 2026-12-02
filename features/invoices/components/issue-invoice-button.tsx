"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { issueInvoiceAction } from "@/features/invoices/actions/invoice-actions";
import type { Locale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

export function IssueInvoiceButton({
  tenantId,
  invoiceId,
}: {
  tenantId: string;
  invoiceId: string;
}) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Invoices.issue");
  const common = useTranslations("Invoices.common");
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-col items-end gap-2">
      <Button
        type="button"
        onClick={() =>
          startTransition(async () => {
            setServerMessage(null);
            const result = await issueInvoiceAction({ locale, tenantId, invoiceId });
            if (result?.status === "error") setServerMessage(result.message);
          })
        }
        disabled={isPending}
      >
        {isPending ? t("submitting") : t("submit")}
      </Button>
      {serverMessage ? <p className="text-sm text-[var(--danger)]">{common(`messages.${serverMessage}`)}</p> : null}
    </div>
  );
}
