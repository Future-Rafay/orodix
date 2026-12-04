import { getTranslations } from "next-intl/server";

import { ContextHelpLink } from "@/components/help/context-help-link";
import { PageHeader } from "@/components/layout/page-header";
import { InvoiceEditor } from "@/features/invoices/components/invoice-editor";
import { getInvoiceLookups } from "@/features/invoices/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type NewInvoicePageProps = {
  params: Promise<{ locale: string }>;
};

export default async function NewInvoicePage({ params }: NewInvoicePageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Invoices.new");
  const listT = await getTranslations("Invoices.list");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const lookups = await getInvoiceLookups(currentTenant.id);

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/sales/invoices"), label: listT("title") }}
        title={t("title")}
        description={t("description")}
        action={<ContextHelpLink locale={locale} articleSlug="create-invoice" />}
      />
      <InvoiceEditor tenantId={currentTenant.id} {...lookups} />
    </div>
  );
}
