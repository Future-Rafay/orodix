import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowRight, ExternalLink, ListTree, Package, ShoppingBag } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { getStorefrontById } from "@/features/ecommerce/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

const stockPolicyKey = { show_available_only: "availableOnly", show_all: "showAll", hide_numbers: "hideNumbers" } as const;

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

  const listT = await getTranslations("Ecommerce.admin.storefronts");
  const sections = [
    { key: "products", icon: Package },
    { key: "navigation", icon: ListTree },
    { key: "orders", icon: ShoppingBag },
  ] as const;

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, "/storefronts"), label: listT("title") }}
        title={storefront.name}
        description={t("description", { code: storefront.code })}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href={buildLocalePath(locale, `/store/${storefront.code}`) as Route} className={buttonVariants({ variant: "outline" })}>
              <ExternalLink />
              {t("visit")}
            </Link>
            <Link href={buildLocalePath(locale, `/storefronts/${storefront.id}/theme`) as Route} className={buttonVariants()}>
              {t("theme")}
            </Link>
          </div>
        }
      />

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle>{t("cards.locales")}</CardTitle>
            <CardDescription>{t("cards.localesDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="font-medium">{storefront.active_locales.join(", ").toUpperCase()}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("cards.currency")}</CardTitle>
            <CardDescription>{t("cards.currencyDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="font-medium">{storefront.currency_code}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("cards.stockPolicy")}</CardTitle>
            <CardDescription>{t("cards.stockPolicyDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="font-medium">{stockPolicyKey[storefront.stock_display_policy as keyof typeof stockPolicyKey] ? listT(`stockPolicies.${stockPolicyKey[storefront.stock_display_policy as keyof typeof stockPolicyKey]}`) : storefront.stock_display_policy}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("cards.checkoutMode")}</CardTitle>
            <CardDescription>{t("cards.checkoutModeDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="font-medium">{(storefront.checkout_config.guestCheckout ?? true) ? t("guestCheckout.on") : t("guestCheckout.off")}</CardContent>
        </Card>
      </div>

      <nav className="grid gap-3 sm:grid-cols-3">
        {sections.map((section) => (
          <Link
            key={section.key}
            href={buildLocalePath(locale, `/storefronts/${storefront.id}/${section.key}`) as Route}
            className="group flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 shadow-xs transition-colors hover:border-primary/40"
          >
            <span className="flex items-center gap-3 font-medium">
              <section.icon className="size-4 text-muted-foreground" />
              {t(`links.${section.key}`)}
            </span>
            <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
      </nav>
    </div>
  );
}
