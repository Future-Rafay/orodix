import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { saveStorefrontNavigationAction } from "@/features/ecommerce/actions";
import { getStorefrontById, listStorefrontNavigation } from "@/features/ecommerce/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type StorefrontNavigationPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function StorefrontNavigationPage({ params }: StorefrontNavigationPageProps) {
  const { locale: localeParam, id } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Ecommerce.admin.navigation");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const storefront = await getStorefrontById(currentTenant.id, id);
  if (!storefront) notFound();
  const { nodes, translations } = await listStorefrontNavigation(currentTenant.id, storefront.id);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description", { name: storefront.name })} />
      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("existingTitle")}</CardTitle>
            <CardDescription>{t("existingDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {nodes.map((node) => {
              const label = translations.find((entry) => entry.node_id === node.id && entry.locale === locale)?.label
                ?? translations.find((entry) => entry.node_id === node.id && entry.locale === storefront.default_locale)?.label
                ?? node.target_ref;
              return (
                <div key={node.id} className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/30 p-4">
                  <div className="font-medium">{label}</div>
                  <div className="text-sm text-[var(--muted-foreground)]">{node.node_type} · {node.target_ref}</div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("createTitle")}</CardTitle>
            <CardDescription>{t("createDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={saveStorefrontNavigationAction} className="space-y-4">
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="tenantId" value={currentTenant.id} />
              <input type="hidden" name="storefrontId" value={storefront.id} />
              <div className="space-y-2">
                <label className="text-sm font-medium">{t("fields.type")}</label>
                <Select name="nodeType">
                  <option value="category">{t("types.category")}</option>
                  <option value="collection">{t("types.collection")}</option>
                  <option value="custom_page">{t("types.customPage")}</option>
                  <option value="search_preset">{t("types.searchPreset")}</option>
                  <option value="external_link">{t("types.externalLink")}</option>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">{t("fields.targetRef")}</label>
                <Input name="targetRef" required />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">{t("fields.labelEn")}</label>
                <Input name="labelEn" required />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t("fields.labelDe")}</label>
                  <Input name="labelDe" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t("fields.labelFr")}</label>
                  <Input name="labelFr" />
                </div>
              </div>
              <Button type="submit">{t("save")}</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
