import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { receiveTransferAction, sendTransferAction } from "@/features/operations/actions";
import { getTransferById } from "@/features/operations/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type TransferDetailPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function TransferDetailPage({ params }: TransferDetailPageProps) {
  const { locale: localeParam, id } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const t = await getTranslations("Operations.transfers");
  const { transfer, lines } = await getTransferById(currentTenant.id, id);

  if (!transfer) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t("detailTitle")} description={t("detailDescription", { id: transfer.id })} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card className="border-white/70 bg-white/88"><CardHeader><CardTitle>{t("columns.status")}</CardTitle></CardHeader><CardContent>{transfer.status}</CardContent></Card>
        <Card className="border-white/70 bg-white/88"><CardHeader><CardTitle>{t("columns.from")}</CardTitle></CardHeader><CardContent>{transfer.from_branch_id}</CardContent></Card>
        <Card className="border-white/70 bg-white/88"><CardHeader><CardTitle>{t("columns.to")}</CardTitle></CardHeader><CardContent>{transfer.to_branch_id}</CardContent></Card>
        <Card className="border-white/70 bg-white/88"><CardHeader><CardTitle>{t("notes")}</CardTitle></CardHeader><CardContent>{transfer.notes || "-"}</CardContent></Card>
      </div>

      <TableWrapper>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>{t("columns.item")}</TableHeaderCell>
              <TableHeaderCell>{t("quantityRequested")}</TableHeaderCell>
              <TableHeaderCell>{t("quantitySent")}</TableHeaderCell>
              <TableHeaderCell>{t("quantityReceived")}</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {lines.map((line) => (
              <TableRow key={line.id}>
                <TableCell>{Array.isArray(line.item) ? line.item[0]?.sku : line.item_id}</TableCell>
                <TableCell>{line.quantity_requested}</TableCell>
                <TableCell>{line.quantity_sent}</TableCell>
                <TableCell>{line.quantity_received}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrapper>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("sendTitle")}</CardTitle></CardHeader>
          <CardContent>
            <form action={sendTransferAction} className="flex gap-3">
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="tenantId" value={currentTenant.id} />
              <input type="hidden" name="transferId" value={transfer.id} />
              <Input name="quantitySent" type="number" min="0.001" step="0.001" />
              <Button type="submit">{t("sendAction")}</Button>
            </form>
          </CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("receiveTitle")}</CardTitle></CardHeader>
          <CardContent>
            <form action={receiveTransferAction} className="flex gap-3">
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="tenantId" value={currentTenant.id} />
              <input type="hidden" name="transferId" value={transfer.id} />
              <Input name="quantityReceived" type="number" min="0.001" step="0.001" />
              <Button type="submit">{t("receiveAction")}</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
