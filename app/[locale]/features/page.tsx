import type { Metadata } from "next";
import type { Route } from "next";
import Link from "next/link";

import { MarketingPageShell } from "@/components/marketing/marketing-page-shell";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { marketingContent } from "@/features/marketing/content";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type FeaturesPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: FeaturesPageProps): Promise<Metadata> {
  const localeParam = (await params).locale;
  const content = marketingContent[(isLocale(localeParam) ? localeParam : "en") as Locale];
  return { title: content.nav.features, description: content.hero.description };
}

export default async function FeaturesPage({ params }: FeaturesPageProps) {
  const localeParam = (await params).locale;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const content = marketingContent[locale];

  return (
    <MarketingPageShell locale={locale}>
      <section className="px-4 py-20">
        <div className="mx-auto max-w-7xl space-y-12">
          <div className="max-w-3xl space-y-4">
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">{content.nav.features}</p>
            <h1 className="text-5xl font-semibold tracking-tight">{content.hero.title}</h1>
            <p className="text-lg leading-8 text-muted-foreground">{content.hero.description}</p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {content.pillars.map((pillar) => (
              <Card key={pillar.title}>
                <CardHeader>
                  <CardTitle>{pillar.title}</CardTitle>
                  <CardDescription>{pillar.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {content.features.map((feature) => (
              <div key={feature.title} className="rounded-lg border border-border bg-card p-6">
                <h2 className="font-semibold">{feature.title}</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{feature.description}</p>
              </div>
            ))}
          </div>
          <Link href={buildLocalePath(locale, "/register") as Route} className={buttonVariants({ size: "lg" })}>
            {content.hero.primaryCta}
          </Link>
        </div>
      </section>
    </MarketingPageShell>
  );
}
