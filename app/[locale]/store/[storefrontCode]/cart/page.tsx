import type { Route } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { updateCartAction } from "@/features/ecommerce/actions";
import { getCartSummary } from "@/features/ecommerce/server/repository";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type PublicCartPageProps = {
  params: Promise<{ locale: string; storefrontCode: string }>;
  searchParams: Promise<{ error?: string }>;
};

export default async function PublicCartPage({ params, searchParams }: PublicCartPageProps) {
  const { locale: localeParam, storefrontCode } = await params;
  const { error } = await searchParams;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Ecommerce.cart");
  const sessionKey = (await cookies()).get(`orodix-cart-${storefrontCode}`)?.value ?? "";
  const cart = sessionKey ? await getCartSummary({ storefrontCode, sessionKey, locale }) : null;

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f6f7f2_0%,#ffffff_100%)]">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-[#18321f]">{t("title")}</h1>
            <p className="mt-2 text-sm text-[#5a6d60]">{t("description")}</p>
          </div>
          <Link href={buildLocalePath(locale, `/store/${storefrontCode}`) as Route} className={buttonVariants({ variant: "secondary" })}>
            {t("continueShopping")}
          </Link>
        </div>

        {error === "unavailable" ? (
          <p role="alert" className="mt-6 rounded-2xl border border-[var(--danger-soft)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">
            {t("unavailableError")}
          </p>
        ) : null}

        {!cart || cart.lines.length === 0 ? (
          <Card className="mt-8 border-white/70 bg-white/88">
            <CardHeader>
              <CardTitle>{t("emptyTitle")}</CardTitle>
              <CardDescription>{t("emptyDescription")}</CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <div className="mt-8 grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
            <Card className="border-white/70 bg-white/88">
              <CardHeader>
                <CardTitle>{t("linesTitle")}</CardTitle>
              </CardHeader>
              <CardContent>
                <form action={updateCartAction} className="space-y-4">
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="storefrontCode" value={storefrontCode} />
                  {cart.lines.map((line) => (
                    <div key={line.lineId} className="grid gap-3 rounded-2xl border border-[var(--border)] p-4 md:grid-cols-[1fr_auto_auto] md:items-center">
                      <div>
                        <div className="font-medium">{line.title}</div>
                        <div className="text-sm text-[var(--muted-foreground)]">{line.sku} · {line.availabilityLabel}</div>
                      </div>
                      <input type="hidden" name="lineId" value={line.lineId} />
                      <Input name="quantity" type="number" min="0" step="1" defaultValue={String(line.quantity)} className="max-w-24" />
                      <div className="text-right font-medium">{line.lineTotal} {line.currencyCode}</div>
                    </div>
                  ))}
                  <Button type="submit">{t("updateCart")}</Button>
                </form>
              </CardContent>
            </Card>
            <Card className="border-white/70 bg-white/88">
              <CardHeader>
                <CardTitle>{t("summaryTitle")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between"><span>{t("subtotal")}</span><span>{cart.subtotal} {cart.storefront.currency_code}</span></div>
                <div className="flex justify-between"><span>{t("tax")}</span><span>{cart.tax} {cart.storefront.currency_code}</span></div>
                <div className="flex justify-between text-lg font-semibold"><span>{t("total")}</span><span>{cart.total} {cart.storefront.currency_code}</span></div>
                <Link href={buildLocalePath(locale, `/store/${storefrontCode}/checkout`) as Route} className={buttonVariants()}>
                  {t("checkout")}
                </Link>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
