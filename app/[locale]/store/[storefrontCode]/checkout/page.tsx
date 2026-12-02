import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { createCheckoutSessionAction, createEcommerceOrderAction } from "@/features/ecommerce/actions";
import { getCartSummary } from "@/features/ecommerce/server/repository";
import { isLocale, type Locale } from "@/lib/i18n";

type PublicCheckoutPageProps = {
  params: Promise<{ locale: string; storefrontCode: string }>;
  searchParams: Promise<{ session?: string; order?: string }>;
};

export default async function PublicCheckoutPage({ params, searchParams }: PublicCheckoutPageProps) {
  const { locale: localeParam, storefrontCode } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { session, order } = await searchParams;
  const t = await getTranslations("Ecommerce.checkout");
  const sessionKey = (await cookies()).get(`orodix-cart-${storefrontCode}`)?.value ?? "";
  const cart = sessionKey ? await getCartSummary({ storefrontCode, sessionKey, locale }) : null;

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f7f2ea_0%,#ffffff_100%)]">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-[#18321f]">{t("title")}</h1>
          <p className="text-sm text-[#5a6d60]">{t("description")}</p>
        </div>

        {order ? (
          <Card className="mt-8 border-white/70 bg-white/88">
            <CardHeader>
              <CardTitle>{t("successTitle")}</CardTitle>
              <CardDescription>{t("successDescription", { order })}</CardDescription>
            </CardHeader>
          </Card>
        ) : null}

        <div className="mt-8 grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
          <Card className="border-white/70 bg-white/88">
            <CardHeader>
              <CardTitle>{t("customerTitle")}</CardTitle>
              <CardDescription>{t("customerDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              <form action={createCheckoutSessionAction} className="space-y-4">
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="storefrontCode" value={storefrontCode} />
                <div className="grid gap-4 md:grid-cols-2">
                  <Input name="fullName" placeholder={t("fields.fullName")} required />
                  <Input name="companyName" placeholder={t("fields.companyName")} />
                  <Input name="email" type="email" placeholder={t("fields.email")} required />
                  <Input name="phone" placeholder={t("fields.phone")} required />
                  <Input name="billingLine1" placeholder={t("fields.billingLine1")} required />
                  <Input name="billingLine2" placeholder={t("fields.billingLine2")} />
                  <Input name="billingPostalCode" placeholder={t("fields.billingPostalCode")} required />
                  <Input name="billingCity" placeholder={t("fields.billingCity")} required />
                  <Input name="billingCountry" placeholder={t("fields.billingCountry")} required />
                  <Input name="shippingLine1" placeholder={t("fields.shippingLine1")} />
                  <Input name="shippingLine2" placeholder={t("fields.shippingLine2")} />
                  <Input name="shippingPostalCode" placeholder={t("fields.shippingPostalCode")} />
                  <Input name="shippingCity" placeholder={t("fields.shippingCity")} />
                  <Input name="shippingCountry" placeholder={t("fields.shippingCountry")} />
                </div>
                <Input name="paymentOption" defaultValue="manual_invoice" placeholder={t("fields.paymentOption")} required />
                <Textarea name="orderNote" placeholder={t("fields.orderNote")} />
                <Button type="submit">{t("createSession")}</Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-white/70 bg-white/88">
            <CardHeader>
              <CardTitle>{t("summaryTitle")}</CardTitle>
              <CardDescription>{t("summaryDescription")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between"><span>{t("subtotal")}</span><span>{cart?.subtotal ?? 0} {cart?.storefront.currency_code ?? "CHF"}</span></div>
              <div className="flex justify-between"><span>{t("tax")}</span><span>{cart?.tax ?? 0} {cart?.storefront.currency_code ?? "CHF"}</span></div>
              <div className="flex justify-between text-lg font-semibold"><span>{t("total")}</span><span>{cart?.total ?? 0} {cart?.storefront.currency_code ?? "CHF"}</span></div>
              {session ? (
                <form action={createEcommerceOrderAction} className="space-y-3 pt-4">
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="storefrontCode" value={storefrontCode} />
                  <input type="hidden" name="checkoutSessionId" value={session} />
                  <Input name="paymentProvider" defaultValue="manual_invoice" />
                  <Input name="providerReference" placeholder={t("fields.providerReference")} />
                  <input type="hidden" name="paymentStatus" value="initiated" />
                  <Button type="submit" size="lg">{t("placeOrder")}</Button>
                </form>
              ) : (
                <div className="rounded-2xl bg-[var(--muted)] p-4 text-sm text-[var(--muted-foreground)]">{t("sessionHint")}</div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
