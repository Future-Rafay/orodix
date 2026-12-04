import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { DataTable } from "@/components/layout/data-table";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { receiveTransferAction, sendTransferAction } from "@/features/operations/actions";
import { getTransferById } from "@/features/operations/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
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
      <PageHeader
        back={{ href: buildLocalePath(locale, "/operations/transfers"), label: t("title") }}
        title={t("detailTitle")}
        description={t("detailDescription", { id: transfer.id })}
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card><CardHeader><CardTitle>{t("columns.status")}</CardTitle></CardHeader><CardContent>{transfer.status}</CardContent></Card>
        <Card><CardHeader><CardTitle>{t("columns.from")}</CardTitle></CardHeader><CardContent>{transfer.from_branch_id}</CardContent></Card>
        <Card><CardHeader><CardTitle>{t("columns.to")}</CardTitle></CardHeader><CardContent>{transfer.to_branch_id}</CardContent></Card>
        <Card><CardHeader><CardTitle>{t("notes")}</CardTitle></CardHeader><CardContent>{transfer.notes || "-"}</CardContent></Card>
      </div>

      <DataTable
        data={lines}
        rowKey={(line) => line.id}
        columns={[
          { key: "item", header: t("columns.item"), mobile: "title", cell: (line) => Array.isArray(line.item) ? line.item[0]?.sku : line.item_id },
          { key: "quantityRequested", header: t("quantityRequested"), align: "right", cell: (line) => line.quantity_requested },
          { key: "quantitySent", header: t("quantitySent"), align: "right", cell: (line) => line.quantity_sent },
          { key: "quantityReceived", header: t("quantityReceived"), align: "right", cell: (line) => line.quantity_received },
        ]}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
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
        <Card>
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
