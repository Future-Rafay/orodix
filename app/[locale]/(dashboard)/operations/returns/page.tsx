import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { createReturnAction } from "@/features/operations/actions";
import { getOperationsLookups, listReturns } from "@/features/operations/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type ReturnsPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function ReturnsPage({ params }: ReturnsPageProps) {
  const localeParam = (await params).locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const t = await getTranslations("Operations.returns");
  const [returns, lookups] = await Promise.all([
    listReturns(currentTenant.id),
    getOperationsLookups(currentTenant.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("createTitle")}</CardTitle>
          <CardDescription>{t("createDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={createReturnAction} className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="tenantId" value={currentTenant.id} />
            <select name="sourceSalesDocumentId" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
              {lookups.invoices.map((invoice) => (
                <option key={invoice.id} value={invoice.id}>{invoice.document_number || invoice.id}</option>
              ))}
            </select>
            <select name="sourceChannel" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
              <option value="invoice">invoice</option>
              <option value="pos">pos</option>
              <option value="ecommerce">ecommerce</option>
            </select>
            <select name="branchId" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
              <option value="">{t("unassigned")}</option>
              {lookups.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
            </select>
            <select name="itemId" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
              {lookups.items.map((item) => <option key={item.id} value={item.id}>{item.sku}</option>)}
            </select>
            <select name="returnMethod" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
              <option value="refund_only">refund_only</option>
              <option value="restock_and_refund">restock_and_refund</option>
              <option value="exchange">exchange</option>
              <option value="store_credit">store_credit</option>
            </select>
            <Input name="quantityReturned" type="number" min="0.001" step="0.001" placeholder={t("quantityReturned")} />
            <Input name="refundAmount" type="number" min="0" step="0.01" placeholder={t("refundAmount")} />
            <Input name="reasonCode" placeholder={t("reasonCode")} />
            <Input name="notes" placeholder={t("notes")} />
            <Button type="submit">{t("createAction")}</Button>
          </form>
        </CardContent>
      </Card>

      {returns.length === 0 ? (
        <EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />
      ) : (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{t("columns.sourceDocument")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.channel")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.method")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.status")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.open")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {returns.map((returnRow) => (
                <TableRow key={returnRow.id}>
                  <TableCell>{returnRow.source_sales_document_id}</TableCell>
                  <TableCell>{returnRow.source_channel}</TableCell>
                  <TableCell>{returnRow.return_method}</TableCell>
                  <TableCell>{returnRow.status}</TableCell>
                  <TableCell>
                    <Link
                      href={buildLocalePath(locale, `/operations/returns/${returnRow.id}`) as Route}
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
