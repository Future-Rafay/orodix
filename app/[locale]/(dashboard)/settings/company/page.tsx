import { getTranslations } from "next-intl/server";
import type { Route } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CompanySettingsForm } from "@/features/tenant/components/company-settings-form";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { getSignedTenantLogoUrl, getTenantSettings, listTenantPaymentTerms } from "@/features/tenant/server/settings";
import { isLocale, type Locale } from "@/lib/i18n";
import { appRoutes } from "@/lib/routes";

type CompanyPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function CompanyPage({ params }: CompanyPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Settings.company");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const [settings, paymentTerms] = await Promise.all([
    getTenantSettings(currentTenant.id),
    listTenantPaymentTerms(currentTenant.id),
  ]);

  if (!settings) {
    throw new Error("tenant-settings-not-found");
  }

  const logoUrl = await getSignedTenantLogoUrl(settings.logo_path);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>Business Behaviors</CardTitle>
          <CardDescription>
            Enable reusable POS behavior modules for this tenant.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href={appRoutes.businessBehaviors(locale) as Route}
            className={buttonVariants({ variant: "outline" })}
          >
            Open Business Behaviors
          </Link>
        </CardContent>
      </Card>
      <CompanySettingsForm tenantId={currentTenant.id} settings={settings} paymentTerms={paymentTerms} logoUrl={logoUrl} />
    </div>
  );
}
