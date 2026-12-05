import type { Metadata } from "next";
import type { Route } from "next";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

import { MarketingPageShell } from "@/components/marketing/marketing-page-shell";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { marketingContent } from "@/features/marketing/content";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type PricingPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: PricingPageProps): Promise<Metadata> {
  const localeParam = (await params).locale;
  const content = marketingContent[(isLocale(localeParam) ? localeParam : "en") as Locale];
  return { title: content.nav.pricing, description: content.pricing.description };
}

export default async function PricingPage({ params }: PricingPageProps) {
  const localeParam = (await params).locale;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const content = marketingContent[locale];

  return (
    <MarketingPageShell locale={locale}>
      <section className="px-4 py-20">
        <div className="mx-auto max-w-7xl space-y-10">
          <div className="max-w-3xl space-y-4">
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">{content.nav.pricing}</p>
            <h1 className="text-5xl font-semibold tracking-tight">{content.pricing.title}</h1>
            <p className="text-lg leading-8 text-muted-foreground">{content.pricing.description}</p>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {content.pricing.plans.map((plan) => (
              <Card key={plan.name}>
                <CardHeader>
                  <CardTitle>{plan.name}</CardTitle>
                  <p className="text-4xl font-semibold">{plan.price}</p>
                  <CardDescription>{plan.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="space-y-3">
                    {plan.features.map((feature) => (
                      <div key={feature} className="flex items-center gap-2 text-sm">
                        <CheckCircle2 className="size-4 text-success" />
                        {feature}
                      </div>
                    ))}
                  </div>
                  <Link href={buildLocalePath(locale, plan.name === "Free" ? "/register" : "/help") as Route} className={buttonVariants()}>
                    {plan.cta}
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </MarketingPageShell>
  );
}
