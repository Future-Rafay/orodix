import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableWrapper,
} from "@/components/ui/table";
import { listOverdueInvoices } from "@/features/invoices/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency, formatDate } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type RemindersPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function RemindersPage({ params }: RemindersPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Reminders.list");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const invoices = await listOverdueInvoices(currentTenant.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <Link href={buildLocalePath(locale, "/sales/reminders/settings") as Route} className={buttonVariants()}>
            {t("settings")}
          </Link>
        }
      />
      {invoices.length === 0 ? (
        <EmptyState
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Link
              href={buildLocalePath(locale, "/sales/invoices") as Route}
              className={buttonVariants({ variant: "secondary" })}
            >
              {t("openInvoices")}
            </Link>
          }
        />
      ) : (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{t("columns.invoice")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.customer")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.dueDate")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.balance")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.open")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {invoices.map((invoice) => (
                <TableRow key={invoice.id}>
                  <TableCell>{invoice.document_number || t("draftNumber")}</TableCell>
                  <TableCell>{invoice.customer?.display_name || "-"}</TableCell>
                  <TableCell>{formatDate(invoice.due_date, locale)}</TableCell>
                  <TableCell className="numeric-cell">
                    {formatCurrency(Number(invoice.balance_amount), locale, invoice.currency_code)}
                  </TableCell>
                  <TableCell>
                    <Link
                      href={buildLocalePath(locale, `/sales/invoices/${invoice.id}`) as Route}
                      className="font-medium text-[var(--primary)]"
                    >
                      {t("view")}
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrapper>
      )}
    </div>
  );
}
