import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { updateStorefrontThemeAction } from "@/features/ecommerce/actions";
import { getStorefrontById } from "@/features/ecommerce/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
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
      <PageHeader title={t("title")} description={t("description", { name: storefront.name })} />
      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("formTitle")}</CardTitle>
          <CardDescription>{t("formDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={updateStorefrontThemeAction} className="grid gap-4 md:grid-cols-2">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="storefrontId" value={storefront.id} />
            <div className="space-y-2">
              <label className="text-sm font-medium">{t("fields.primaryColor")}</label>
              <Input name="primaryColor" defaultValue={String(storefront.theme_config.primaryColor ?? "#14532d")} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">{t("fields.secondaryColor")}</label>
              <Input name="secondaryColor" defaultValue={String(storefront.theme_config.secondaryColor ?? "#f4a261")} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">{t("fields.surfaceStyle")}</label>
              <Input name="surfaceStyle" defaultValue={String(storefront.theme_config.surfaceStyle ?? "soft")} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">{t("fields.typography")}</label>
              <Input name="typography" defaultValue={String(storefront.theme_config.typography ?? "Aptos")} />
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
