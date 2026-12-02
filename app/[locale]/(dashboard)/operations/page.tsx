import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type OperationsOverviewPageProps = {
  params: Promise<{ locale: string }>;
};

const modules = [
  "fulfillment",
  "reservations",
  "transfers",
  "returns",
  "promotions",
  "notifications",
] as const;

export default async function OperationsOverviewPage({ params }: OperationsOverviewPageProps) {
  const localeParam = (await params).locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  await requireCurrentTenantContext(locale);
  const t = await getTranslations("Operations.overview");

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {modules.map((moduleKey) => (
          <Card key={moduleKey} className="border-white/70 bg-white/88">
            <CardHeader>
              <CardTitle>{t(`cards.${moduleKey}.title`)}</CardTitle>
              <CardDescription>{t(`cards.${moduleKey}.description`)}</CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href={buildLocalePath(locale, `/operations/${moduleKey}`) as Route}
                className={buttonVariants()}
              >
                {t("open")}
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
