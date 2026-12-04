import type { Route } from "next";
import Link from "next/link";
import { BellRing } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { DataTable } from "@/components/layout/data-table";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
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
          <Link href={buildLocalePath(locale, "/sales/reminders/settings") as Route} className={buttonVariants({ variant: "outline" })}>
            {t("settings")}
          </Link>
        }
      />
      <DataTable
        data={invoices}
        rowKey={(invoice) => invoice.id}
        emptyState={
          <EmptyState
            icon={<BellRing />}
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
            cell: (invoice) => (
              <Link
                href={buildLocalePath(locale, `/sales/invoices/${invoice.id}#send-reminder`) as Route}
                className="font-medium text-primary hover:underline"
              >
                {invoice.document_number || t("draftNumber")}
              </Link>
            ),
          },
          { key: "customer", header: t("columns.customer"), cell: (invoice) => invoice.customer?.display_name || "-" },
          {
            key: "dueDate",
            header: t("columns.dueDate"),
            className: "whitespace-nowrap",
            cell: (invoice) => <span className="text-warning">{formatDate(invoice.due_date, locale)}</span>,
          },
          {
            key: "balance",
            header: t("columns.balance"),
            align: "right",
            cell: (invoice) => formatCurrency(Number(invoice.balance_amount), locale, invoice.currency_code),
          },
        ]}
        rowActions={(invoice) => (
          <Link
            href={buildLocalePath(locale, `/sales/invoices/${invoice.id}#send-reminder`) as Route}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {t("view")}
          </Link>
        )}
      />
    </div>
  );
}
