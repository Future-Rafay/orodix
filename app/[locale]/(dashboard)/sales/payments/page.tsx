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
import { listPayments } from "@/features/invoices/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency, formatDate } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type PaymentsPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function PaymentsPage({ params }: PaymentsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Payments.list");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const payments = await listPayments(currentTenant.id);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      {payments.length === 0 ? (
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
                <TableHeaderCell>{t("columns.date")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.invoice")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.method")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.amount")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {payments.map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell>{formatDate(payment.payment_date, locale)}</TableCell>
                  <TableCell>{payment.invoice?.document_number || t("unissued")}</TableCell>
                  <TableCell>{payment.payment_method}</TableCell>
                  <TableCell className="numeric-cell">
                    {formatCurrency(Number(payment.amount), locale, "CHF")}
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
