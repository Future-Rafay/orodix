import type { Route } from "next";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { DataTable } from "@/components/layout/data-table";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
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
  const methodT = await getTranslations("Invoices.paymentForm");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const payments = await listPayments(currentTenant.id);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <DataTable
        data={payments}
        rowKey={(payment) => payment.id}
        emptyState={
          <EmptyState
            icon={<Wallet />}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
            action={
              <Link href={buildLocalePath(locale, "/sales/invoices") as Route} className={buttonVariants({ variant: "secondary" })}>
                {t("openInvoices")}
              </Link>
            }
          />
        }
        columns={[
          {
            key: "invoice",
            header: t("columns.invoice"),
            mobile: "title",
            cell: (payment) => (
              <Link
                href={buildLocalePath(locale, `/sales/invoices/${payment.invoice_id}`) as Route}
                className="font-medium text-primary hover:underline"
              >
                {payment.invoice?.document_number || t("unissued")}
              </Link>
            ),
          },
          { key: "date", header: t("columns.date"), className: "whitespace-nowrap", cell: (payment) => formatDate(payment.payment_date, locale) },
          {
            key: "method",
            header: t("columns.method"),
            cell: (payment) =>
              methodT.has(`methods.${payment.payment_method}`) ? methodT(`methods.${payment.payment_method}`) : payment.payment_method,
          },
          {
            key: "amount",
            header: t("columns.amount"),
            align: "right",
            cell: (payment) => formatCurrency(Number(payment.amount), locale, payment.invoice?.currency_code ?? "CHF"),
          },
        ]}
      />
    </div>
  );
}
