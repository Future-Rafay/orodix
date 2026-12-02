import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button, buttonVariants } from "@/components/ui/button";
import { createStorefrontAction } from "@/features/ecommerce/actions";
import { listStorefronts } from "@/features/ecommerce/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type StorefrontsPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function StorefrontsPage({ params }: StorefrontsPageProps) {
  const localeParam = (await params).locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Ecommerce.admin.storefronts");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const storefronts = await listStorefronts(currentTenant.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={<span className="rounded-full border bg-[var(--muted)] px-3 py-2 text-sm text-[var(--muted-foreground)]">{t("summary", { count: storefronts.length })}</span>}
      />

      <div className="grid gap-6 xl:grid-cols-[1.3fr_0.7fr]">
        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("existingTitle")}</CardTitle>
            <CardDescription>{t("existingDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {storefronts.length === 0 ? (
              <EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {storefronts.map((storefront) => (
                  <Card key={storefront.id} className="border-[var(--border)] bg-[var(--muted)]/30">
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between gap-3">
                        <span>{storefront.name}</span>
                        <span className="rounded-full bg-white px-3 py-1 text-xs uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
                          {storefront.code}
                        </span>
                      </CardTitle>
                      <CardDescription>
                        {storefront.currency_code} · {storefront.default_locale.toUpperCase()}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-wrap gap-2">
                      <Link href={buildLocalePath(locale, `/storefronts/${storefront.id}`) as Route} className={buttonVariants()}>
                        {t("open")}
                      </Link>
                      <Link href={buildLocalePath(locale, `/store/${storefront.code}`) as Route} className={buttonVariants({ variant: "secondary" })}>
                        {t("visit")}
                      </Link>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("createTitle")}</CardTitle>
            <CardDescription>{t("createDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={createStorefrontAction} className="space-y-4">
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="tenantId" value={currentTenant.id} />
              <div className="space-y-2">
                <label className="text-sm font-medium">{t("fields.name")}</label>
                <Input name="name" required />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">{t("fields.code")}</label>
                <Input name="code" required />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t("fields.defaultLocale")}</label>
                  <Select name="defaultLocale" defaultValue="en">
                    <option value="en">English</option>
                    <option value="de">Deutsch</option>
                    <option value="fr">Francais</option>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t("fields.currency")}</label>
                  <Input name="currencyCode" defaultValue="CHF" required />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">{t("fields.stockPolicy")}</label>
                <Select name="stockDisplayPolicy" defaultValue="show_available_only">
                  <option value="show_available_only">{t("stockPolicies.availableOnly")}</option>
                  <option value="show_all">{t("stockPolicies.showAll")}</option>
                  <option value="hide_numbers">{t("stockPolicies.hideNumbers")}</option>
                </Select>
              </div>
              <Button type="submit" className="w-full">{t("createAction")}</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
