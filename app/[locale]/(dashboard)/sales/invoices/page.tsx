import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { ContextHelpLink } from "@/components/help/context-help-link";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableWrapper,
} from "@/components/ui/table";
import { InvoiceQuickActions } from "@/features/invoices/components/invoice-quick-actions";
import { listInvoices } from "@/features/invoices/server/repository";
import { getInvoiceLookups } from "@/features/invoices/server/repository";
import { isInvoiceOverdue } from "@/features/invoices/server/rules";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency, formatDate } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type InvoicesPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    q?: string;
    status?: string;
    overdue?: string;
    branch?: string;
    customer?: string;
    channel?: string;
    from?: string;
    to?: string;
  }>;
};

export default async function InvoicesPage({ params, searchParams }: InvoicesPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { q, status, overdue, branch, customer, channel, from, to } = (await searchParams) ?? {};
  const t = await getTranslations("Invoices.list");
  const { currentTenant, currentMembershipRole } = await requireCurrentTenantContext(locale);
  const canManageEmail = ["owner", "admin", "manager"].includes(currentMembershipRole);
  const [{ branches, customers }, invoices] = await Promise.all([
    getInvoiceLookups(currentTenant.id),
    listInvoices({
      tenantId: currentTenant.id,
      search: q,
      status,
      overdueOnly: overdue === "true",
      branchId: branch,
      customerId: customer,
      channel,
      dateFrom: from,
      dateTo: to,
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ContextHelpLink locale={locale} articleSlug="create-invoice" />
            <Link href={buildLocalePath(locale, "/sales/invoices/new") as Route} className={buttonVariants()}>
              {t("create")}
            </Link>
          </div>
        }
      />
      <DataTableToolbar
        placeholder={t("searchPlaceholder")}
        searchValue={q}
        submitLabel={t("applyFilters")}
        summary={t("summary", { count: invoices.length })}
        resetHref={buildLocalePath(locale, "/sales/invoices")}
        resetLabel={t("filters.reset")}
        filters={
          <>
            <Select name="status" defaultValue={status ?? ""}>
              <option value="">{t("filters.allStatuses")}</option>
              <option value="draft">{t("statuses.draft")}</option>
              <option value="issued">{t("statuses.issued")}</option>
              <option value="partially_paid">{t("statuses.partially_paid")}</option>
              <option value="paid">{t("statuses.paid")}</option>
              <option value="overdue">{t("statuses.overdue")}</option>
            </Select>
            <Select name="overdue" defaultValue={overdue ?? ""}>
              <option value="">{t("filters.allAges")}</option>
              <option value="true">{t("filters.overdueOnly")}</option>
            </Select>
            <Select name="branch" defaultValue={branch ?? ""}>
              <option value="">{t("filters.allBranches")}</option>
              {branches.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </Select>
            <Select name="customer" defaultValue={customer ?? ""}>
              <option value="">{t("filters.allCustomers")}</option>
              {customers.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.display_name}
                </option>
              ))}
            </Select>
            <Select name="channel" defaultValue={channel ?? ""}>
              <option value="">{t("filters.allChannels")}</option>
              <option value="invoice">{t("channels.invoice")}</option>
            </Select>
            <input
              type="date"
              name="from"
              defaultValue={from ?? ""}
              className="min-h-10 rounded-2xl border border-[var(--border)] bg-white px-3 py-2 text-sm"
            />
            <input
              type="date"
              name="to"
              defaultValue={to ?? ""}
              className="min-h-10 rounded-2xl border border-[var(--border)] bg-white px-3 py-2 text-sm"
            />
          </>
        }
        actions={
          <Link href={buildLocalePath(locale, "/sales/invoices/new") as Route} className={buttonVariants()}>
            {t("create")}
          </Link>
        }
      />
      {invoices.length === 0 ? (
        <EmptyState
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Link
              href={buildLocalePath(locale, "/sales/invoices/new") as Route}
              className={buttonVariants({ variant: "secondary" })}
            >
              {t("create")}
            </Link>
          }
        />
      ) : (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{t("columns.number")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.customer")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.branch")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.issueDate")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.dueDate")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.channel")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.locale")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.paid")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.total")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.balance")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.lastReminder")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.status")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.actions")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {invoices.map((invoice) => {
                const lastReminderAt =
                  (invoice as typeof invoice & { last_reminder_at?: string | null }).last_reminder_at ?? null;
                const snapshot = (invoice.snapshot_data ?? {}) as {
                  tenant?: { name?: string | null };
                  paymentTerms?: { name?: string | null };
                };

                return (
                <TableRow key={invoice.id}>
                  <TableCell>
                    <Link
                      href={buildLocalePath(locale, `/sales/invoices/${invoice.id}`) as Route}
                      className="font-medium text-[var(--primary)]"
                    >
                      {invoice.document_number || t("draftNumber")}
                    </Link>
                    <div className="text-sm text-[var(--muted-foreground)]">
                      {invoice.reference_number || invoice.branch?.name}
                    </div>
                  </TableCell>
                  <TableCell>{invoice.customer?.display_name || "-"}</TableCell>
                  <TableCell>{invoice.branch?.name || "-"}</TableCell>
                  <TableCell>{formatDate(invoice.issue_date, locale)}</TableCell>
                  <TableCell>{formatDate(invoice.due_date, locale)}</TableCell>
                  <TableCell>{t(`channels.${invoice.sales_channel ?? "invoice"}`)}</TableCell>
                  <TableCell>{invoice.document_locale.toUpperCase()}</TableCell>
                  <TableCell className="numeric-cell">
                    {formatCurrency(Number(invoice.paid_amount), locale, invoice.currency_code)}
                  </TableCell>
                  <TableCell className="numeric-cell">
                    {formatCurrency(Number(invoice.total_amount), locale, invoice.currency_code)}
                  </TableCell>
                  <TableCell className="numeric-cell">
                    {formatCurrency(Number(invoice.balance_amount), locale, invoice.currency_code)}
                  </TableCell>
                  <TableCell>
                    {lastReminderAt ? formatDate(lastReminderAt, locale) : "-"}
                  </TableCell>
                  <TableCell>
                    {(() => {
                      const isOverdue = isInvoiceOverdue({
                        status: invoice.status,
                        balanceAmount: Number(invoice.balance_amount),
                        dueDate: invoice.due_date,
                      });
                      const badgeStatus =
                        invoice.status === "paid"
                          ? "paid"
                          : invoice.status === "draft"
                            ? "draft"
                            : isOverdue
                              ? "overdue"
                              : "issued";
                      const badgeLabel = isOverdue ? t("statuses.overdue") : t(`statuses.${invoice.status}`);

                      return <StatusBadge status={badgeStatus} label={badgeLabel} />;
                    })()}
                  </TableCell>
                  <TableCell>
                    <InvoiceQuickActions
                      tenantId={currentTenant.id}
                      invoiceId={invoice.id}
                      invoiceNumber={invoice.document_number ?? invoice.id}
                      companyName={snapshot.tenant?.name ?? currentTenant.name}
                      customerName={invoice.customer?.display_name || "-"}
                      documentLocale={invoice.document_locale}
                      issueDate={invoice.issue_date}
                      dueDate={invoice.due_date}
                      totalAmount={Number(invoice.total_amount)}
                      currencyCode={invoice.currency_code}
                      paymentTermsName={snapshot.paymentTerms?.name ?? null}
                      defaultRecipient={invoice.email_recipient_snapshot ?? invoice.customer?.email ?? null}
                      lastEmailedAt={invoice.last_emailed_at ?? null}
                      canRecordPayment={invoice.status !== "draft"}
                      canDeliver={invoice.status !== "draft"}
                      canManageEmail={canManageEmail}
                    />
                  </TableCell>
                </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableWrapper>
      )}
    </div>
  );
}
