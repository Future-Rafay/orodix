import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { getEcommerceOrderDetail } from "@/features/ecommerce/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type StorefrontOrderDetailPageProps = {
  params: Promise<{ locale: string; id: string; orderId: string }>;
};

export default async function StorefrontOrderDetailPage({ params }: StorefrontOrderDetailPageProps) {
  const { locale: localeParam, orderId } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Ecommerce.admin.orderDetail");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const order = await getEcommerceOrderDetail(currentTenant.id, orderId);
  if (!order) notFound();

  return (
    <div className="space-y-6">
      <PageHeader title={order.documentNumber ?? order.invoiceId.slice(0, 8)} description={t("description")} />
      <div className="grid gap-6 md:grid-cols-3">
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.customer")}</CardTitle></CardHeader>
          <CardContent>{order.customer?.display_name ?? order.metadata?.customer_email ?? "-"}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.financial")}</CardTitle></CardHeader>
          <CardContent>{order.status}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader><CardTitle>{t("cards.fulfillment")}</CardTitle></CardHeader>
          <CardContent>{order.metadata?.fulfillment_status ?? "unfulfilled"}</CardContent>
        </Card>
      </div>
      <TableWrapper>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>{t("columns.description")}</TableHeaderCell>
              <TableHeaderCell>{t("columns.quantity")}</TableHeaderCell>
              <TableHeaderCell>{t("columns.unitPrice")}</TableHeaderCell>
              <TableHeaderCell>{t("columns.tax")}</TableHeaderCell>
              <TableHeaderCell>{t("columns.total")}</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {order.lines.map((line) => (
              <TableRow key={line.id}>
                <TableCell>{line.description}</TableCell>
                <TableCell>{line.quantity}</TableCell>
                <TableCell>{line.unit_price}</TableCell>
                <TableCell>{line.line_tax_amount}</TableCell>
                <TableCell>{line.line_total}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrapper>
    </div>
  );
}
