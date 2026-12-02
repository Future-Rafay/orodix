import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { addToCartAction } from "@/features/ecommerce/actions";
import { getStorefrontProduct } from "@/features/ecommerce/server/repository";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type PublicProductPageProps = {
  params: Promise<{ locale: string; storefrontCode: string; slug: string }>;
};

export default async function PublicProductPage({ params }: PublicProductPageProps) {
  const { locale: localeParam, storefrontCode, slug } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Ecommerce.product");
  const product = await getStorefrontProduct({ storefrontCode, locale, slug });
  if (!product) notFound();

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f7faf4_0%,#fff9ef_100%)]">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <Link href={buildLocalePath(locale, `/store/${storefrontCode}`) as Route} className="text-sm font-medium text-[#335c45]">
          {t("back")}
        </Link>
        <div className="mt-6 grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <Card className="border-white/70 bg-white/88">
            <CardContent className="p-10">
              <div className="rounded-[32px] bg-[linear-gradient(135deg,#e8f1e2_0%,#f8efda_100%)] p-20 text-center text-sm text-[#55675a]">
                {product.heroImagePath || product.title}
              </div>
            </CardContent>
          </Card>
          <div className="space-y-6">
            <Card className="border-white/70 bg-white/88">
              <CardHeader>
                <CardDescription>{product.categoryLabel || product.item.sku}</CardDescription>
                <CardTitle className="text-4xl tracking-tight text-[#18321f]">{product.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="text-3xl font-semibold text-[#18321f]">{product.price} {product.currencyCode}</div>
                <div className="text-sm text-[#54685a]">{product.availabilityLabel}</div>
                <p className="text-sm leading-7 text-[#586a5d]">{product.shortDescription || t("fallbackDescription")}</p>
                <form action={addToCartAction} className="space-y-4">
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="storefrontCode" value={storefrontCode} />
                  <input type="hidden" name="publicationId" value={product.publicationId} />
                  <div className="max-w-28 space-y-2">
                    <label className="text-sm font-medium">{t("quantity")}</label>
                    <Input name="quantity" type="number" min="1" step="1" defaultValue="1" />
                  </div>
                  <Button type="submit" size="lg" disabled={!product.isInStock}>{t("addToCart")}</Button>
                </form>
              </CardContent>
            </Card>
            <Card className="border-white/70 bg-white/88">
              <CardHeader>
                <CardTitle>{t("details")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm leading-7 text-[#586a5d]">
                <p>{product.longDescription || product.shortDescription || t("fallbackDescription")}</p>
                <div>{t("sku")}: {product.item.sku}</div>
                <div>{t("taxNote", { rate: product.taxRate })}</div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
