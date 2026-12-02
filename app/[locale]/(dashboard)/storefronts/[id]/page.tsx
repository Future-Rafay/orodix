import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { getStorefrontById } from "@/features/ecommerce/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type StorefrontDetailPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function StorefrontDetailPage({ params }: StorefrontDetailPageProps) {
  const { locale: localeParam, id } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Ecommerce.admin.storefrontDetail");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const storefront = await getStorefrontById(currentTenant.id, id);

  if (!storefront) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={storefront.name}
        description={t("description", { code: storefront.code })}
        action={
          <div className="flex gap-2">
            <Link href={buildLocalePath(locale, `/store/${storefront.code}`) as Route} className={buttonVariants({ variant: "secondary" })}>
              {t("visit")}
            </Link>
            <Link href={buildLocalePath(locale, `/storefronts/${storefront.id}/theme`) as Route} className={buttonVariants()}>
              {t("theme")}
            </Link>
          </div>
        }
      />

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("cards.locales")}</CardTitle>
            <CardDescription>{t("cards.localesDescription")}</CardDescription>
          </CardHeader>
          <CardContent>{storefront.active_locales.join(", ").toUpperCase()}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("cards.currency")}</CardTitle>
            <CardDescription>{t("cards.currencyDescription")}</CardDescription>
          </CardHeader>
          <CardContent>{storefront.currency_code}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("cards.stockPolicy")}</CardTitle>
            <CardDescription>{t("cards.stockPolicyDescription")}</CardDescription>
          </CardHeader>
          <CardContent>{storefront.stock_display_policy}</CardContent>
        </Card>
        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("cards.checkoutMode")}</CardTitle>
            <CardDescription>{t("cards.checkoutModeDescription")}</CardDescription>
          </CardHeader>
          <CardContent>{String(storefront.checkout_config.guestCheckout ?? true)}</CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Link href={buildLocalePath(locale, `/storefronts/${storefront.id}/products`) as Route} className={buttonVariants()}>
          {t("links.products")}
        </Link>
        <Link href={buildLocalePath(locale, `/storefronts/${storefront.id}/navigation`) as Route} className={buttonVariants({ variant: "secondary" })}>
          {t("links.navigation")}
        </Link>
        <Link href={buildLocalePath(locale, `/storefronts/${storefront.id}/orders`) as Route} className={buttonVariants({ variant: "outline" })}>
          {t("links.orders")}
        </Link>
      </div>
    </div>
  );
}
