import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { ContextHelpLink } from "@/components/help/context-help-link";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableWrapper,
} from "@/components/ui/table";
import { InvoiceEditor } from "@/features/invoices/components/invoice-editor";
import { InvoiceOutputActions } from "@/features/invoices/components/invoice-output-actions";
import { IssueInvoiceButton } from "@/features/invoices/components/issue-invoice-button";
import { PaymentForm } from "@/features/invoices/components/payment-form";
import {
  getInvoiceActivityLog,
  getInvoiceDeliveryContext,
  getDocumentDeliveryLogs,
  getInvoiceLines,
  getInvoiceLookups,
  getInvoicePayments,
  getInvoiceReminderLogs,
  getInvoiceStatusHistory,
} from "@/features/invoices/server/repository";
import { isInvoiceOverdue } from "@/features/invoices/server/rules";
import { ReminderSendForm } from "@/features/reminders/components/reminder-settings-form";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { formatCurrency, formatDate } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type InvoiceDetailPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function InvoiceDetailPage({ params }: InvoiceDetailPageProps) {
  const { locale: localeParam = "en", id } = (await params) ?? {};
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Invoices.detail");
  const tenantContext = await requireCurrentTenantContext(locale);
  const [invoice, lines, payments, reminders, history, lookups, deliveryLogs] = await Promise.all([
    getInvoiceDeliveryContext(tenantContext.currentTenant.id, id),
    getInvoiceLines(tenantContext.currentTenant.id, id),
    getInvoicePayments(tenantContext.currentTenant.id, id),
    getInvoiceReminderLogs(tenantContext.currentTenant.id, id),
    getInvoiceStatusHistory(tenantContext.currentTenant.id, id),
    getInvoiceLookups(tenantContext.currentTenant.id),
    getDocumentDeliveryLogs(tenantContext.currentTenant.id, id),
  ]);

  if (!invoice) notFound();

  const activity = await getInvoiceActivityLog(tenantContext.currentTenant.id, id);
  const overdue = isInvoiceOverdue({
    status: invoice.status,
    balanceAmount: Number(invoice.balance_amount),
    dueDate: invoice.due_date,
  });
  const badgeTone =
    invoice.status === "draft" ? "draft" : invoice.status === "paid" ? "paid" : overdue ? "overdue" : "issued";
  const badgeLabel = overdue ? t("statuses.overdue") : t(`statuses.${invoice.status}`);
  const canManageEmail = ["owner", "admin", "manager"].includes(tenantContext.currentMembershipRole);
  const snapshot = (invoice.snapshot_data ?? {}) as {
    tenant?: { name?: string | null };
    paymentTerms?: { name?: string | null };
  };
  const defaultRecipient = invoice.email_recipient_snapshot ?? invoice.customer?.email ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={invoice.document_number || t("draftTitle")}
        description={`${t("description")} · ${invoice.document_locale.toUpperCase()}`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <ContextHelpLink locale={locale} articleSlug="create-invoice" />
            <StatusBadge status={badgeTone} label={badgeLabel} />
            {invoice.status !== "draft" ? (
              <InvoiceOutputActions
                tenantId={tenantContext.currentTenant.id}
                invoiceId={invoice.id}
                invoiceNumber={invoice.document_number ?? invoice.id}
                companyName={snapshot.tenant?.name ?? tenantContext.currentTenant.name}
                customerName={invoice.customer?.legal_name || invoice.customer?.display_name || "-"}
                documentLocale={invoice.document_locale}
                issueDate={invoice.issue_date}
                dueDate={invoice.due_date}
                totalAmount={Number(invoice.total_amount)}
                currencyCode={invoice.currency_code}
                paymentTermsName={snapshot.paymentTerms?.name ?? null}
                defaultRecipient={defaultRecipient}
                lastEmailedAt={invoice.last_emailed_at ?? null}
                canManageEmail={canManageEmail}
              />
            ) : null}
            {invoice.status === "draft" ? (
              <IssueInvoiceButton tenantId={tenantContext.currentTenant.id} invoiceId={invoice.id} />
            ) : null}
          </div>
        }
      />

      {invoice.status === "draft" ? (
        <InvoiceEditor tenantId={tenantContext.currentTenant.id} invoice={invoice} lines={lines} {...lookups} />
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-7">
            <Card className="border-white/70 bg-white/88"><CardContent className="p-5"><div className="text-sm text-[var(--muted-foreground)]">{t("summary.subtotal")}</div><div className="text-xl font-semibold">{formatCurrency(Number(invoice.subtotal_amount), locale, invoice.currency_code)}</div></CardContent></Card>
            <Card className="border-white/70 bg-white/88"><CardContent className="p-5"><div className="text-sm text-[var(--muted-foreground)]">{t("summary.discount")}</div><div className="text-xl font-semibold">{formatCurrency(Number(invoice.discount_amount), locale, invoice.currency_code)}</div></CardContent></Card>
            <Card className="border-white/70 bg-white/88"><CardContent className="p-5"><div className="text-sm text-[var(--muted-foreground)]">{t("summary.tax")}</div><div className="text-xl font-semibold">{formatCurrency(Number(invoice.tax_amount), locale, invoice.currency_code)}</div></CardContent></Card>
            <Card className="border-white/70 bg-white/88"><CardContent className="p-5"><div className="text-sm text-[var(--muted-foreground)]">{t("summary.fees")}</div><div className="text-xl font-semibold">{formatCurrency(Number(invoice.fee_amount), locale, invoice.currency_code)}</div></CardContent></Card>
            <Card className="border-white/70 bg-white/88"><CardContent className="p-5"><div className="text-sm text-[var(--muted-foreground)]">{t("summary.total")}</div><div className="text-xl font-semibold">{formatCurrency(Number(invoice.total_amount), locale, invoice.currency_code)}</div></CardContent></Card>
            <Card className="border-white/70 bg-white/88"><CardContent className="p-5"><div className="text-sm text-[var(--muted-foreground)]">{t("summary.paid")}</div><div className="text-xl font-semibold">{formatCurrency(Number(invoice.paid_amount), locale, invoice.currency_code)}</div></CardContent></Card>
            <Card className="border-white/70 bg-white/88"><CardContent className="p-5"><div className="text-sm text-[var(--muted-foreground)]">{t("summary.balance")}</div><div className="text-xl font-semibold">{formatCurrency(Number(invoice.balance_amount), locale, invoice.currency_code)}</div></CardContent></Card>
          </div>

          <Card className="border-white/70 bg-white/88">
            <CardHeader><CardTitle>{t("linesTitle")}</CardTitle></CardHeader>
            <CardContent>
              <TableWrapper className="border-0 bg-transparent">
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell>{t("columns.description")}</TableHeaderCell>
                      <TableHeaderCell className="numeric-cell">{t("columns.quantity")}</TableHeaderCell>
                      <TableHeaderCell>{t("columns.unit")}</TableHeaderCell>
                      <TableHeaderCell className="numeric-cell">{t("columns.unitPrice")}</TableHeaderCell>
                      <TableHeaderCell className="numeric-cell">{t("columns.total")}</TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {lines.map((line) => (
                      <TableRow key={line.id}>
                        <TableCell>{line.description}</TableCell>
                        <TableCell className="numeric-cell">{Number(line.quantity).toFixed(2)}</TableCell>
                        <TableCell>{line.unit_snapshot}</TableCell>
                        <TableCell className="numeric-cell">{formatCurrency(Number(line.unit_price), locale, invoice.currency_code)}</TableCell>
                        <TableCell className="numeric-cell">{formatCurrency(Number(line.line_total), locale, invoice.currency_code)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableWrapper>
            </CardContent>
          </Card>

          <div className="grid gap-6 xl:grid-cols-2">
            <div id="record-payment">
              <PaymentForm tenantId={tenantContext.currentTenant.id} invoiceId={invoice.id} />
            </div>
            <div id="send-reminder">
              <ReminderSendForm tenantId={tenantContext.currentTenant.id} invoiceId={invoice.id} />
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-5">
            <Card className="border-white/70 bg-white/88">
              <CardHeader><CardTitle>{t("paymentsTitle")}</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {payments.length === 0 ? <p className="text-sm text-[var(--muted-foreground)]">{t("emptyPayments")}</p> : payments.map((payment) => (
                  <div key={payment.id} className="rounded-2xl border bg-[var(--muted)] p-4">
                    <div className="font-medium">{formatCurrency(Number(payment.amount), locale, invoice.currency_code)}</div>
                    <div className="text-sm text-[var(--muted-foreground)]">{formatDate(payment.payment_date, locale)} - {payment.payment_method}</div>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card className="border-white/70 bg-white/88">
              <CardHeader><CardTitle>{t("remindersTitle")}</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {reminders.length === 0 ? <p className="text-sm text-[var(--muted-foreground)]">{t("emptyReminders")}</p> : reminders.map((reminder) => (
                  <div key={reminder.id} className="rounded-2xl border bg-[var(--muted)] p-4">
                    <div className="font-medium">{t("reminderLabel", { level: reminder.reminder_level })}</div>
                    <div className="text-sm text-[var(--muted-foreground)]">{formatDate(reminder.created_at, locale)} - {reminder.locale_snapshot.toUpperCase()}</div>
                    <div className="text-sm text-[var(--muted-foreground)]">
                      {formatCurrency(Number(reminder.fee_amount), locale, invoice.currency_code)}
                      {reminder.notes ? ` - ${reminder.notes}` : ""}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card className="border-white/70 bg-white/88">
              <CardHeader><CardTitle>{t("historyTitle")}</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {history.map((entry) => (
                  <div key={entry.id} className="rounded-2xl border bg-[var(--muted)] p-4">
                    <div className="font-medium">{t(`statuses.${entry.status}`)}</div>
                    <div className="text-sm text-[var(--muted-foreground)]">{formatDate(entry.created_at, locale)}{entry.note ? ` - ${entry.note}` : ""}</div>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card className="border-white/70 bg-white/88">
              <CardHeader><CardTitle>{t("activityTitle")}</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {activity.length === 0 ? <p className="text-sm text-[var(--muted-foreground)]">{t("emptyActivity")}</p> : activity.map((entry) => (
                  <div key={entry.id} className="rounded-2xl border bg-[var(--muted)] p-4">
                    <div className="font-medium">{t(`activity.${entry.action_type}`)}</div>
                    <div className="text-sm text-[var(--muted-foreground)]">
                      {formatDate(entry.created_at, locale)}
                      {entry.metadata?.locale_snapshot ? ` - ${String(entry.metadata.locale_snapshot).toUpperCase()}` : ""}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card className="border-white/70 bg-white/88">
              <CardHeader><CardTitle>{t("deliveryTitle")}</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {deliveryLogs.length === 0 ? <p className="text-sm text-[var(--muted-foreground)]">{t("emptyDeliveries")}</p> : deliveryLogs.map((entry) => (
                  <div key={entry.id} className="rounded-2xl border bg-[var(--muted)] p-4">
                    <div className="font-medium">{entry.delivery_type ?? entry.channel}</div>
                    <div className="text-sm text-[var(--muted-foreground)]">
                      {formatDate(entry.created_at, locale)}
                      {(entry.recipient_email ?? entry.recipient) ? ` - ${entry.recipient_email ?? entry.recipient}` : ""}
                    </div>
                    <div className="text-sm text-[var(--muted-foreground)]">
                      {entry.status}
                      {entry.error_message ? ` - ${entry.error_message}` : ""}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
