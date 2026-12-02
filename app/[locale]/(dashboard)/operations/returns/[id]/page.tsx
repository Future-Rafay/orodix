import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { completeReturnAction } from "@/features/operations/actions";
import { getReturnById } from "@/features/operations/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type ReturnDetailPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function ReturnDetailPage({ params }: ReturnDetailPageProps) {
  const { locale: localeParam, id } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const t = await getTranslations("Operations.returns");
  const { returnRow, lines } = await getReturnById(currentTenant.id, id);

  if (!returnRow) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t("detailTitle")} description={t("detailDescription", { id: returnRow.id })} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card className="border-white/70 bg-white/88"><CardHeader><CardTitle>{t("columns.sourceDocument")}</CardTitle></CardHeader><CardContent>{returnRow.source_sales_document_id}</CardContent></Card>
        <Card className="border-white/70 bg-white/88"><CardHeader><CardTitle>{t("columns.channel")}</CardTitle></CardHeader><CardContent>{returnRow.source_channel}</CardContent></Card>
        <Card className="border-white/70 bg-white/88"><CardHeader><CardTitle>{t("columns.method")}</CardTitle></CardHeader><CardContent>{returnRow.return_method}</CardContent></Card>
        <Card className="border-white/70 bg-white/88"><CardHeader><CardTitle>{t("columns.status")}</CardTitle></CardHeader><CardContent>{returnRow.status}</CardContent></Card>
      </div>

      <TableWrapper>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>{t("columns.item")}</TableHeaderCell>
              <TableHeaderCell>{t("quantityReturned")}</TableHeaderCell>
              <TableHeaderCell>{t("refundAmount")}</TableHeaderCell>
              <TableHeaderCell>{t("restockCondition")}</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {lines.map((line) => (
              <TableRow key={line.id}>
                <TableCell>{Array.isArray(line.item) ? line.item[0]?.sku : line.item_id}</TableCell>
                <TableCell>{line.quantity_returned}</TableCell>
                <TableCell>{line.refund_amount}</TableCell>
                <TableCell>{line.restock_condition}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrapper>

      <Card className="border-white/70 bg-white/88">
        <CardHeader><CardTitle>{t("completeTitle")}</CardTitle></CardHeader>
        <CardContent>
          <form action={completeReturnAction} className="grid gap-4 md:grid-cols-4">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="tenantId" value={currentTenant.id} />
            <input type="hidden" name="returnId" value={returnRow.id} />
            <Input name="quantityRestocked" type="number" min="0" step="0.001" placeholder={t("quantityRestocked")} />
            <Input name="refundAmount" type="number" min="0" step="0.01" placeholder={t("refundAmount")} />
            <select name="restockCondition" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
              <option value="sellable">sellable</option>
              <option value="damaged">damaged</option>
              <option value="open_box">open_box</option>
              <option value="quarantine">quarantine</option>
            </select>
            <Button type="submit">{t("completeAction")}</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
