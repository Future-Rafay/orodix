import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { DataTable } from "@/components/layout/data-table";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { getEcommerceOrderDetail } from "@/features/ecommerce/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency, formatNumber } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type StorefrontOrderDetailPageProps = {
  params: Promise<{ locale: string; id: string; orderId: string }>;
};

export default async function StorefrontOrderDetailPage({ params }: StorefrontOrderDetailPageProps) {
  const { locale: localeParam, id, orderId } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Ecommerce.admin.orderDetail");
  const ordersT = await getTranslations("Ecommerce.admin.orders");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const order = await getEcommerceOrderDetail(currentTenant.id, orderId);
  if (!order) notFound();
  const money = (value: number | string) => formatCurrency(Number(value), locale, order.currencyCode);
  const fulfillment = order.metadata?.fulfillment_status ?? "unfulfilled";

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, `/storefronts/${id}/orders`), label: ordersT("title") }}
        title={order.documentNumber ?? order.invoiceId.slice(0, 8)}
        description={t("description")}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={t("cards.customer")} value={order.customer?.display_name ?? order.metadata?.customer_email ?? "-"} />
        <StatCard
          label={t("cards.financial")}
          value={ordersT.has(`statuses.${order.status}`) ? ordersT(`statuses.${order.status}`) : order.status}
        />
        <StatCard
          label={t("cards.fulfillment")}
          value={ordersT.has(`fulfillmentStatuses.${fulfillment}`) ? ordersT(`fulfillmentStatuses.${fulfillment}`) : fulfillment}
        />
      </div>
      <DataTable
        data={order.lines}
        rowKey={(line) => line.id}
        columns={[
          { key: "description", header: t("columns.description"), mobile: "title", cell: (line) => line.description },
          { key: "quantity", header: t("columns.quantity"), align: "right", cell: (line) => formatNumber(Number(line.quantity), locale) },
          { key: "unitPrice", header: t("columns.unitPrice"), align: "right", className: "whitespace-nowrap", cell: (line) => money(line.unit_price) },
          { key: "tax", header: t("columns.tax"), align: "right", className: "whitespace-nowrap", cell: (line) => money(line.line_tax_amount) },
          { key: "total", header: t("columns.total"), align: "right", className: "whitespace-nowrap", cell: (line) => money(line.line_total) },
        ]}
      />
    </div>
  );
}
