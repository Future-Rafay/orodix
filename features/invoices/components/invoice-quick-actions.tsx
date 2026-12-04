"use client";

import type { Route } from "next";
import Link from "next/link";
import { Bell, Copy, Download, Eye, Mail, MoreHorizontal, Printer, Wallet } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { duplicateInvoiceAction } from "@/features/invoices/actions/invoice-actions";
import { InvoiceEmailDialog } from "@/features/invoices/components/invoice-email-dialog";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";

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

/** Row actions for an invoice, in one menu so list rows stay one line high. */
export function InvoiceQuickActions(props: InvoiceQuickActionsProps) {
  const { tenantId, invoiceId, canRecordPayment, canDeliver, canManageEmail, lastEmailedAt } = props;
  const locale = useLocale() as Locale;
  const t = useTranslations("Invoices.list");
  const common = useTranslations("Invoices.common");
  const ui = useTranslations("Ui");
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const href = (path: string) => buildLocalePath(locale, `/sales/invoices/${invoiceId}${path}`) as Route;

  return (
    <div className="flex flex-col items-end gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={ui("moreActions")} disabled={isPending}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem asChild>
            <Link href={href("")}><Eye />{t("actions.open")}</Link>
          </DropdownMenuItem>
          {canRecordPayment ? (
            <>
              <DropdownMenuItem asChild>
                <Link href={href("#record-payment")}><Wallet />{t("actions.recordPayment")}</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={href("#send-reminder")}><Bell />{t("actions.send")}</Link>
              </DropdownMenuItem>
            </>
          ) : null}
          {canDeliver ? (
            <>
              <DropdownMenuItem disabled={!canManageEmail} onSelect={() => setEmailOpen(true)}>
                <Mail />
                {lastEmailedAt ? t("actions.resendEmail") : t("actions.sendEmail")}
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={href("/print")}><Printer />{t("actions.print")}</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={href("/pdf")}><Download />{t("actions.downloadPdf")}</Link>
              </DropdownMenuItem>
            </>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() =>
              startTransition(async () => {
                setServerMessage(null);
                const result = await duplicateInvoiceAction({ locale, tenantId, invoiceId });
                if (result?.status === "error") {
                  setServerMessage(result.message);
                }
              })
            }
          >
            <Copy />
            {isPending ? t("actions.duplicating") : t("actions.duplicate")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {emailOpen ? (
        <InvoiceEmailDialog
          {...props}
          mode={lastEmailedAt ? "resend" : "send"}
          defaultOpen
          hideTrigger
          onOpenChange={(open) => (open ? undefined : setEmailOpen(false))}
        />
      ) : null}
      {serverMessage ? <p className="text-sm text-danger">{common(`messages.${serverMessage}`)}</p> : null}
    </div>
  );
}
