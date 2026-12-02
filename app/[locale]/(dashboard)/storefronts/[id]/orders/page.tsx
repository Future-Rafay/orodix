import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { getStorefrontById, listEcommerceOrders } from "@/features/ecommerce/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type StorefrontOrdersPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function StorefrontOrdersPage({ params }: StorefrontOrdersPageProps) {
  const { locale: localeParam, id } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Ecommerce.admin.orders");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const storefront = await getStorefrontById(currentTenant.id, id);
  if (!storefront) notFound();
  const orders = await listEcommerceOrders({ tenantId: currentTenant.id, storefrontId: storefront.id });

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description", { name: storefront.name })} />
      <TableWrapper>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>{t("columns.order")}</TableHeaderCell>
              <TableHeaderCell>{t("columns.customer")}</TableHeaderCell>
              <TableHeaderCell>{t("columns.financialStatus")}</TableHeaderCell>
              <TableHeaderCell>{t("columns.fulfillmentStatus")}</TableHeaderCell>
              <TableHeaderCell>{t("columns.total")}</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {orders.map((order) => (
              <TableRow key={order.invoiceId}>
                <TableCell>
                  <Link href={buildLocalePath(locale, `/storefronts/${storefront.id}/orders/${order.invoiceId}`) as Route} className="font-medium text-[var(--primary)]">
                    {order.documentNumber ?? order.invoiceId.slice(0, 8)}
                  </Link>
                </TableCell>
                <TableCell>
                  <div>{order.customerName || order.customerEmail}</div>
                  <div className="text-sm text-[var(--muted-foreground)]">{order.customerEmail}</div>
                </TableCell>
                <TableCell>{order.status}</TableCell>
                <TableCell>{order.fulfillmentStatus}</TableCell>
                <TableCell>{order.totalAmount}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrapper>
    </div>
  );
}
