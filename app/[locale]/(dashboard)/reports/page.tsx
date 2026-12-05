import type { Route } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { reportContent } from "@/features/reports/content";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type ReportsPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function ReportsPage({ params }: ReportsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const content = reportContent[locale];
  const t = await getTranslations("Reports.business");
  const reportLinks = [
    { slug: "daily-sales", key: "daily-sales" as const },
    { slug: "monthly-sales", key: "monthly-sales-summary" as const },
    { slug: "monthly-invoices", key: "monthly-invoices" as const },
    { slug: "unpaid-invoices", key: "unpaid-overdue-invoices" as const },
    { slug: "payments", key: "payments-received" as const },
    { slug: "sales-by-customer", key: "sales-by-customer" as const },
    { slug: "sales-by-item", key: "sales-by-item" as const },
    { slug: "tax-summary", key: "tax-summary" as const },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t("hubTitle")} description={t("hubDescription")} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {reportLinks.map(({ slug, key }) => (
          <Link
            key={slug}
            href={buildLocalePath(locale, `/reports/${slug}`) as Route}
            className="group rounded-lg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <Card className="h-full transition-colors group-hover:border-primary/40">
              <CardHeader>
                <CardTitle>{content[key].title}</CardTitle>
                <CardDescription>{content[key].description}</CardDescription>
              </CardHeader>
              <CardContent className="flex items-center gap-1 text-sm font-medium text-primary">
                {t("openReport")}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
