import { getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { unsubscribeFormAction } from "@/features/email-marketing/actions";
import { isLocale } from "@/lib/i18n";

type UnsubscribePageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string; status?: string }>;
};

// Opening the link only shows a button: mail scanners that prefetch links must not unsubscribe anyone.
export default async function UnsubscribePage({ params, searchParams }: UnsubscribePageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = isLocale(localeParam) ? localeParam : "en";
  const { token, status } = (await searchParams) ?? {};
  const t = await getTranslations("EmailMarketing.unsubscribe");
  const state = status === "done" ? "done" : status === "invalid" || !token ? "invalid" : "confirm";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--background)] p-4">
      <Card className="w-full max-w-md border-white/70 bg-white">
        <CardHeader>
          <CardTitle>{t(`${state}Title`)}</CardTitle>
          <CardDescription>{t(`${state}Description`)}</CardDescription>
        </CardHeader>
        {state === "confirm" ? (
          <CardContent>
            <form action={unsubscribeFormAction}>
              <input type="hidden" name="token" value={token} />
              <input type="hidden" name="locale" value={locale} />
              <Button type="submit" className="w-full">{t("confirm")}</Button>
            </form>
          </CardContent>
        ) : null}
      </Card>
    </main>
  );
}
