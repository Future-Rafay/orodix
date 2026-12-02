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
    title: "Orodix | Invoicing, POS, and eCommerce in one system",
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
        <div className="absolute inset-x-0 top-0 -z-10 h-[620px] bg-[radial-gradient(circle_at_20%_20%,rgba(15,111,218,0.18),transparent_34%),radial-gradient(circle_at_80%_10%,rgba(18,118,84,0.16),transparent_28%)]" />
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div className="space-y-8">
            <Badge variant="info">{content.hero.eyebrow}</Badge>
            <div className="space-y-5">
              <h1 className="max-w-4xl text-5xl font-semibold tracking-[-0.04em] text-[#10263f] md:text-7xl">
                {content.hero.title}
              </h1>
              <p className="max-w-2xl text-lg leading-8 text-[var(--muted-foreground)]">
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
                <span key={item} className="rounded-full border border-white/80 bg-white/78 px-4 py-2 text-sm font-medium shadow-sm">
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-[36px] border border-white/80 bg-[#10263f] p-4 text-white shadow-panel">
            <div className="rounded-[28px] bg-white/10 p-4">
              <div className="grid gap-3">
                {["Invoice issued", "POS sale completed", "Online order reserved", "Transfer in transit"].map((item, index) => (
                  <div key={item} className="flex items-center justify-between rounded-2xl bg-white px-4 py-4 text-[#10263f]">
                    <span className="font-medium">{item}</span>
                    <span className="rounded-full bg-[#e4f6ee] px-3 py-1 text-xs font-semibold text-[#127654]">
                      {index === 0 ? "paid" : index === 1 ? "fulfilled" : index === 2 ? "reserved" : "tracked"}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-2xl bg-[#dff0ff] p-5 text-[#10263f]">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#0f6fda]">Available to sell</p>
                <p className="mt-2 text-4xl font-semibold">128</p>
                <p className="mt-2 text-sm text-[#496178]">On hand minus active reservations across channels.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="px-4 py-16">
        <div className="mx-auto grid max-w-7xl gap-6 md:grid-cols-3">
          {content.pillars.map((pillar) => (
            <Card key={pillar.title} className="border-white/70 bg-white/88">
              <CardHeader>
                <CardTitle>{pillar.title}</CardTitle>
                <CardDescription>{pillar.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {pillar.features.map((feature) => (
                  <div key={feature} className="flex items-center gap-2 text-sm">
                    <CheckCircle2 className="size-4 text-[var(--success)]" />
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
            <p className="text-[var(--muted-foreground)]">{content.workflow.description}</p>
          </div>
          <div className="grid gap-3 md:grid-cols-5">
            {content.workflow.steps.map((step, index) => (
              <div key={step} className="rounded-[24px] border border-white/70 bg-white/88 p-5 shadow-sm">
                <div className="mb-6 flex size-9 items-center justify-center rounded-full bg-[#10263f] text-sm font-semibold text-white">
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
            <div key={feature.title} className="rounded-[24px] border border-white/70 bg-white/80 p-6">
              <h3 className="font-semibold">{feature.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--muted-foreground)]">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="px-4 py-16">
        <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="rounded-[30px] bg-[#10263f] p-8 text-white">
            <h2 className="text-3xl font-semibold">{content.trust.title}</h2>
            <div className="mt-8 space-y-4">
              {content.trust.points.map((point) => (
                <p key={point} className="rounded-2xl bg-white/10 p-4 text-sm">{point}</p>
              ))}
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {content.useCases.map((useCase) => (
              <Card key={useCase.title} className="border-white/70 bg-white/88">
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
        <div className="mx-auto max-w-5xl rounded-[36px] border border-white/70 bg-white/88 p-8 text-center shadow-panel">
          <h2 className="text-4xl font-semibold tracking-tight">{content.cta.title}</h2>
          <p className="mx-auto mt-3 max-w-2xl text-[var(--muted-foreground)]">{content.cta.description}</p>
          <Link href={primaryHref as Route} className={buttonVariants({ size: "lg", className: "mt-8" })}>
            {authState.isAuthenticated ? content.nav.dashboard : content.cta.action}
          </Link>
        </div>
      </section>
    </MarketingPageShell>
  );
}
