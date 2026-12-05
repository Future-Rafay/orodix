import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ShoppingBag } from "lucide-react";

import { DataTable } from "@/components/layout/data-table";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { getStorefrontById, listEcommerceOrders } from "@/features/ecommerce/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency } from "@/lib/format";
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
  const label = (group: "statuses" | "fulfillmentStatuses", value: string) =>
    t.has(`${group}.${value}`) ? t(`${group}.${value}`) : value;

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, `/storefronts/${storefront.id}`), label: storefront.name }}
        title={t("title")}
        description={t("description", { name: storefront.name })}
      />
      <DataTable
        data={orders}
        rowKey={(order) => order.invoiceId}
        emptyState={<EmptyState icon={<ShoppingBag />} title={t("emptyTitle")} description={t("emptyDescription")} />}
        columns={[
          {
            key: "order",
            header: t("columns.order"),
            mobile: "title",
            cell: (order) => (
              <Link
                href={buildLocalePath(locale, `/storefronts/${storefront.id}/orders/${order.invoiceId}`) as Route}
                className="font-medium text-primary hover:underline"
              >
                {order.documentNumber ?? order.invoiceId.slice(0, 8)}
              </Link>
            ),
          },
          {
            key: "customer",
            header: t("columns.customer"),
            cell: (order) => (
              <div className="min-w-0">
                <div className="truncate">{order.customerName || order.customerEmail}</div>
                {order.customerName ? <div className="truncate text-sm text-muted-foreground">{order.customerEmail}</div> : null}
              </div>
            ),
          },
          {
            key: "financialStatus",
            header: t("columns.financialStatus"),
            mobile: "badge",
            cell: (order) => (
              <StatusBadge
                status={order.status === "paid" ? "paid" : order.status === "draft" ? "draft" : order.status === "overdue" ? "overdue" : "issued"}
                label={label("statuses", order.status)}
              />
            ),
          },
          {
            key: "fulfillmentStatus",
            header: t("columns.fulfillmentStatus"),
            cell: (order) => (
              <StatusBadge
                status={order.fulfillmentStatus === "fulfilled" ? "active" : "inactive"}
                label={label("fulfillmentStatuses", order.fulfillmentStatus)}
              />
            ),
          },
          {
            key: "total",
            header: t("columns.total"),
            align: "right",
            className: "whitespace-nowrap",
            cell: (order) => formatCurrency(Number(order.totalAmount), locale, storefront.currency_code),
          },
        ]}
      />
    </div>
  );
}
