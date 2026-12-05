import { notFound } from "next/navigation";
import { STOREFRONT_THEME_DEFAULTS } from "@/features/ecommerce/storefront-theme";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { updateStorefrontThemeAction } from "@/features/ecommerce/actions";
import { getStorefrontById } from "@/features/ecommerce/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type StorefrontThemePageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function StorefrontThemePage({ params }: StorefrontThemePageProps) {
  const { locale: localeParam, id } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Ecommerce.admin.theme");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const storefront = await getStorefrontById(currentTenant.id, id);
  if (!storefront) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, `/storefronts/${storefront.id}`), label: storefront.name }}
        title={t("title")}
        description={t("description", { name: storefront.name })}
      />
      <Card>
        <CardHeader>
          <CardTitle>{t("formTitle")}</CardTitle>
          <CardDescription>{t("formDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={updateStorefrontThemeAction} className="grid gap-4 md:grid-cols-2">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="storefrontId" value={storefront.id} />
            <div className="space-y-2">
              <label htmlFor="theme-primaryColor" className="text-sm font-medium">{t("fields.primaryColor")}</label>
              <Input id="theme-primaryColor" name="primaryColor" type="color" className="h-11 w-24 cursor-pointer p-1" defaultValue={String(storefront.theme_config.primaryColor ?? STOREFRONT_THEME_DEFAULTS.primaryColor)} />
            </div>
            <div className="space-y-2">
              <label htmlFor="theme-secondaryColor" className="text-sm font-medium">{t("fields.secondaryColor")}</label>
              <Input id="theme-secondaryColor" name="secondaryColor" type="color" className="h-11 w-24 cursor-pointer p-1" defaultValue={String(storefront.theme_config.secondaryColor ?? STOREFRONT_THEME_DEFAULTS.secondaryColor)} />
            </div>
            <div className="space-y-2">
              <label htmlFor="theme-surfaceStyle" className="text-sm font-medium">{t("fields.surfaceStyle")}</label>
              <Input id="theme-surfaceStyle" name="surfaceStyle" defaultValue={String(storefront.theme_config.surfaceStyle ?? STOREFRONT_THEME_DEFAULTS.surfaceStyle)} />
            </div>
            <div className="space-y-2">
              <label htmlFor="theme-typography" className="text-sm font-medium">{t("fields.typography")}</label>
              <Input id="theme-typography" name="typography" defaultValue={String(storefront.theme_config.typography ?? STOREFRONT_THEME_DEFAULTS.typography)} />
            </div>
            <div className="md:col-span-2">
              <Button type="submit">{t("save")}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
