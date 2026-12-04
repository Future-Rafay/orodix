import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { ContextHelpLink } from "@/components/help/context-help-link";
import { DataTable } from "@/components/layout/data-table";
import { PageShell } from "@/components/layout/page-shell";
import { StatCard } from "@/components/layout/stat-card";
import { StatusBadge } from "@/components/layout/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency, formatDate } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type InvoiceDetailPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function InvoiceDetailPage({ params }: InvoiceDetailPageProps) {
  const { locale: localeParam = "en", id } = (await params) ?? {};
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Invoices.detail");
  const listT = await getTranslations("Invoices.list");
  const paymentT = await getTranslations("Invoices.paymentForm");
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

  const money = (value: unknown) => formatCurrency(Number(value), locale, invoice.currency_code);
  const header = {
    back: { href: buildLocalePath(locale, "/sales/invoices"), label: listT("title") },
    title: invoice.document_number || t("draftTitle"),
    meta: <StatusBadge status={badgeTone} label={badgeLabel} />,
    description: `${invoice.customer?.display_name ?? t("description")} · ${invoice.document_locale.toUpperCase()}`,
    secondaryActions: <ContextHelpLink locale={locale} articleSlug="create-invoice" />,
    primaryAction:
      invoice.status === "draft" ? (
        <IssueInvoiceButton tenantId={tenantContext.currentTenant.id} invoiceId={invoice.id} />
      ) : (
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
      ),
  };

  if (invoice.status === "draft") {
    return (
      <PageShell {...header}>
        <InvoiceEditor tenantId={tenantContext.currentTenant.id} invoice={invoice} lines={lines} {...lookups} />
      </PageShell>
    );
  }

  const breakdown = [
    { key: "subtotal", value: invoice.subtotal_amount },
    { key: "discount", value: invoice.discount_amount },
    { key: "tax", value: invoice.tax_amount },
    { key: "fees", value: invoice.fee_amount },
  ] as const;

  return (
    <PageShell
      {...header}
      aside={
        <>
          <TimelineCard
            title={t("paymentsTitle")}
            empty={t("emptyPayments")}
            items={payments.map((payment) => ({
              key: payment.id,
              title: money(payment.amount),
              lines: [
                `${formatDate(payment.payment_date, locale)} · ${paymentT.has(`methods.${payment.payment_method}`) ? paymentT(`methods.${payment.payment_method}`) : payment.payment_method}`,
              ],
            }))}
          />
          <TimelineCard
            title={t("remindersTitle")}
            empty={t("emptyReminders")}
            items={reminders.map((reminder) => ({
              key: reminder.id,
              title: t("reminderLabel", { level: reminder.reminder_level }),
              lines: [
                `${formatDate(reminder.created_at, locale)} · ${reminder.locale_snapshot.toUpperCase()}`,
                `${money(reminder.fee_amount)}${reminder.notes ? ` · ${reminder.notes}` : ""}`,
              ],
            }))}
          />
          <TimelineCard
            title={t("deliveryTitle")}
            empty={t("emptyDeliveries")}
            items={deliveryLogs.map((entry) => ({
              key: entry.id,
              title: entry.delivery_type ?? entry.channel,
              lines: [
                `${formatDate(entry.created_at, locale)}${(entry.recipient_email ?? entry.recipient) ? ` · ${entry.recipient_email ?? entry.recipient}` : ""}`,
                `${entry.status}${entry.error_message ? ` · ${entry.error_message}` : ""}`,
              ],
            }))}
          />
          <TimelineCard
            title={t("historyTitle")}
            empty="-"
            items={history.map((entry) => ({
              key: entry.id,
              title: t(`statuses.${entry.status}`),
              lines: [`${formatDate(entry.created_at, locale)}${entry.note ? ` · ${entry.note}` : ""}`],
            }))}
          />
          <TimelineCard
            title={t("activityTitle")}
            empty={t("emptyActivity")}
            items={activity.map((entry) => ({
              key: entry.id,
              title: t(`activity.${entry.action_type}`),
              lines: [
                `${formatDate(entry.created_at, locale)}${entry.metadata?.locale_snapshot ? ` · ${String(entry.metadata.locale_snapshot).toUpperCase()}` : ""}`,
              ],
            }))}
          />
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={t("summary.total")} value={money(invoice.total_amount)} />
        <StatCard label={t("summary.paid")} value={money(invoice.paid_amount)} />
        <StatCard
          label={t("summary.balance")}
          value={money(invoice.balance_amount)}
          hint={overdue ? badgeLabel : undefined}
          tone={overdue ? "warning" : "default"}
        />
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-semibold">{t("linesTitle")}</h2>
        <DataTable
          data={lines}
          rowKey={(line) => line.id}
          columns={[
            { key: "description", header: t("columns.description"), mobile: "title", cell: (line) => line.description },
            { key: "quantity", header: t("columns.quantity"), align: "right", cell: (line) => Number(line.quantity).toFixed(2) },
            { key: "unit", header: t("columns.unit"), cell: (line) => line.unit_snapshot },
            { key: "unitPrice", header: t("columns.unitPrice"), align: "right", cell: (line) => money(line.unit_price) },
            { key: "total", header: t("columns.total"), align: "right", cell: (line) => money(line.line_total) },
          ]}
          footer={
            <dl className="ml-auto w-full max-w-xs space-y-1.5 text-sm">
              {breakdown.map((row) => (
                <div key={row.key} className="flex justify-between gap-4 text-muted-foreground">
                  <dt>{t(`summary.${row.key}`)}</dt>
                  <dd className="tabular-nums">{money(row.value)}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-4 border-t border-border pt-1.5 font-semibold">
                <dt>{t("summary.total")}</dt>
                <dd className="tabular-nums">{money(invoice.total_amount)}</dd>
              </div>
            </dl>
          }
        />
      </section>

      <div className="grid gap-6 2xl:grid-cols-2">
        <div id="record-payment" className="scroll-mt-20">
          <PaymentForm tenantId={tenantContext.currentTenant.id} invoiceId={invoice.id} />
        </div>
        <div id="send-reminder" className="scroll-mt-20">
          <ReminderSendForm tenantId={tenantContext.currentTenant.id} invoiceId={invoice.id} />
        </div>
      </div>
    </PageShell>
  );
}

type TimelineItem = { key: string; title: string; lines: string[] };

/** Compact history list for the detail aside: newest data first, as the repository returns it. */
function TimelineCard({ title, empty, items }: { title: string; empty: string; items: TimelineItem[] }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((item) => (
              <li key={item.key} className="py-2.5 first:pt-0 last:pb-0">
                <p className="text-sm font-medium">{item.title}</p>
                {item.lines.map((line, index) => (
                  <p key={index} className="text-xs leading-5 text-muted-foreground">
                    {line}
                  </p>
                ))}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
