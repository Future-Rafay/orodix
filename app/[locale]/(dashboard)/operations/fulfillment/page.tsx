import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { buttonVariants } from "@/components/ui/button";
import { listFulfillments } from "@/features/operations/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type FulfillmentQueuePageProps = {
  params: Promise<{ locale: string }>;
};

export default async function FulfillmentQueuePage({ params }: FulfillmentQueuePageProps) {
  const localeParam = (await params).locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const t = await getTranslations("Operations.fulfillment");
  const fulfillments = await listFulfillments(currentTenant.id);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      {fulfillments.length === 0 ? (
        <EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />
      ) : (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{t("columns.document")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.channel")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.method")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.status")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.open")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {fulfillments.map((fulfillment) => (
                <TableRow key={fulfillment.id}>
                  <TableCell>{fulfillment.sales_document_id}</TableCell>
                  <TableCell>{fulfillment.channel}</TableCell>
                  <TableCell>{fulfillment.fulfillment_method}</TableCell>
                  <TableCell>{fulfillment.status}</TableCell>
                  <TableCell>
                    <Link
                      href={buildLocalePath(locale, `/operations/fulfillment/${fulfillment.id}`) as Route}
                      className={buttonVariants({ variant: "secondary" })}
                    >
                      {t("open")}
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
