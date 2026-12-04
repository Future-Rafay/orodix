import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getFulfillmentById } from "@/features/operations/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type FulfillmentDetailPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function FulfillmentDetailPage({ params }: FulfillmentDetailPageProps) {
  const { locale: localeParam, id } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const t = await getTranslations("Operations.fulfillment");
  const fulfillment = await getFulfillmentById(currentTenant.id, id);

  if (!fulfillment) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/operations/fulfillment"), label: t("title") }}
        title={t("detailTitle")}
        description={t("detailDescription", { id: fulfillment.id })}
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader><CardTitle>{t("columns.document")}</CardTitle></CardHeader>
          <CardContent>{fulfillment.sales_document_id}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("columns.channel")}</CardTitle></CardHeader>
          <CardContent>{fulfillment.channel}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("columns.method")}</CardTitle></CardHeader>
          <CardContent>{fulfillment.fulfillment_method}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("columns.status")}</CardTitle></CardHeader>
          <CardContent>{fulfillment.status}</CardContent>
        </Card>
      </div>
    </div>
  );
}
