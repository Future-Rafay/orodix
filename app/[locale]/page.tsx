import type { Metadata } from "next";
import type { Route } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";

import { MarketingPageShell } from "@/components/marketing/marketing-page-shell";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { marketingContent } from "@/features/marketing/content";
import { buildLocalePath } from "@/lib/auth/paths";
import { getServerAuthSession } from "@/lib/auth/session";
import { isLocale, type Locale } from "@/lib/i18n";

type LandingPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: LandingPageProps): Promise<Metadata> {
  const localeParam = (await params).locale;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const content = marketingContent[locale];

  return {
    title: { absolute: `Orodix | ${content.hero.title}` },
    description: content.hero.description,
  };
}

export default async function LandingPage({ params }: LandingPageProps) {
  const localeParam = (await params).locale;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const content = marketingContent[locale];
  const authState = await getServerAuthSession();
  const primaryHref = authState.isAuthenticated ? buildLocalePath(locale, "/dashboard") : buildLocalePath(locale, "/register");
  const primaryLabel = authState.isAuthenticated ? content.nav.dashboard : content.hero.primaryCta;

  return (
    <MarketingPageShell locale={locale}>
      <section className="relative overflow-hidden px-4 py-20 md:py-28">
        <div className="absolute inset-x-0 top-0 -z-10 h-full bg-gradient-to-b from-accent/60 to-background" />
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div className="space-y-8">
            <Badge variant="info">{content.hero.eyebrow}</Badge>
            <div className="space-y-5">
              <h1 className="max-w-4xl text-5xl font-semibold tracking-tight text-foreground md:text-6xl">
                {content.hero.title}
              </h1>
              <p className="max-w-2xl text-lg leading-8 text-muted-foreground">
                {content.hero.description}
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href={primaryHref as Route} className={buttonVariants({ size: "lg" })}>
                {primaryLabel}
                <ArrowRight className="size-4" />
              </Link>
              <Link href={buildLocalePath(locale, "/features") as Route} className={buttonVariants({ variant: "outline", size: "lg" })}>
                {content.hero.secondaryCta}
              </Link>
            </div>
            <div className="flex flex-wrap gap-3">
              {content.hero.proof.map((item) => (
                <span key={item} className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium shadow-xs">
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-4 shadow-overlay" aria-hidden="true">
            <div className="grid gap-2">
              {content.hero.preview.rows.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 rounded-md border border-border bg-background px-4 py-3">
                  <span className="font-medium">{row.label}</span>
                  <span className="rounded-full bg-success-soft px-3 py-1 text-xs font-semibold text-success">
                    {row.status}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 rounded-md bg-accent p-5 text-accent-foreground">
              <p className="text-xs font-semibold uppercase tracking-wide">{content.hero.preview.stockLabel}</p>
              <p className="mt-2 text-4xl font-semibold tabular-nums">128</p>
              <p className="mt-2 text-sm">{content.hero.preview.stockHint}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="px-4 py-16">
        <div className="mx-auto grid max-w-7xl gap-6 md:grid-cols-3">
          {content.pillars.map((pillar) => (
            <Card key={pillar.title}>
              <CardHeader>
                <CardTitle>{pillar.title}</CardTitle>
                <CardDescription>{pillar.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {pillar.features.map((feature) => (
                  <div key={feature} className="flex items-center gap-2 text-sm">
                    <CheckCircle2 className="size-4 text-success" />
                    {feature}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="px-4 py-16">
        <div className="mx-auto max-w-7xl space-y-8">
          <div className="max-w-3xl space-y-3">
            <h2 className="text-4xl font-semibold tracking-tight">{content.workflow.title}</h2>
            <p className="text-muted-foreground">{content.workflow.description}</p>
          </div>
          <div className="grid gap-3 md:grid-cols-5">
            {content.workflow.steps.map((step, index) => (
              <div key={step} className="rounded-lg border border-border bg-card p-5 shadow-xs">
                <div className="mb-6 flex size-9 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                  {index + 1}
                </div>
                <p className="font-semibold">{step}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-16">
        <div className="mx-auto grid max-w-7xl gap-4 md:grid-cols-2 lg:grid-cols-3">
          {content.features.map((feature) => (
            <div key={feature.title} className="rounded-lg border border-border bg-card p-6">
              <h3 className="font-semibold">{feature.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="px-4 py-16">
        <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="rounded-lg bg-foreground p-8 text-background">
            <h2 className="text-3xl font-semibold">{content.trust.title}</h2>
            <div className="mt-8 space-y-4">
              {content.trust.points.map((point) => (
                <p key={point} className="rounded-md bg-background/10 p-4 text-sm">{point}</p>
              ))}
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {content.useCases.map((useCase) => (
              <Card key={useCase.title}>
                <CardHeader>
                  <CardTitle>{useCase.title}</CardTitle>
                  <CardDescription>{useCase.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-16">
        <div className="mx-auto max-w-5xl rounded-lg border border-border bg-card p-8 text-center shadow-xs">
          <h2 className="text-4xl font-semibold tracking-tight">{content.cta.title}</h2>
          <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">{content.cta.description}</p>
          <Link href={primaryHref as Route} className={buttonVariants({ size: "lg", className: "mt-8" })}>
            {authState.isAuthenticated ? content.nav.dashboard : content.cta.action}
          </Link>
        </div>
      </section>
    </MarketingPageShell>
  );
}
