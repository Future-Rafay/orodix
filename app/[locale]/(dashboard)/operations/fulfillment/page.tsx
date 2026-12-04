import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { DataTable } from "@/components/layout/data-table";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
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
      <DataTable
        data={fulfillments}
        rowKey={(fulfillment) => fulfillment.id}
        rowActions={(fulfillment) => (
          <Link href={buildLocalePath(locale, `/operations/fulfillment/${fulfillment.id}`) as Route} className={buttonVariants({ variant: "outline", size: "sm" })}>
            {t("open")}
          </Link>
        )}
        emptyState={<EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />}
        columns={[
          { key: "document", header: t("columns.document"), mobile: "title", cell: (fulfillment) => fulfillment.sales_document_id },
          { key: "channel", header: t("columns.channel"), cell: (fulfillment) => fulfillment.channel },
          { key: "method", header: t("columns.method"), cell: (fulfillment) => fulfillment.fulfillment_method },
          { key: "status", header: t("columns.status"), cell: (fulfillment) => fulfillment.status },
        ]}
      />
    </div>
  );
}
