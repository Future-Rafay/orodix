import type { Metadata } from "next";
import type { Route } from "next";
import Link from "next/link";

import { MarketingPageShell } from "@/components/marketing/marketing-page-shell";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { helpModuleLabels, searchHelpArticles, type HelpModule } from "@/features/help/content";
import { marketingContent } from "@/features/marketing/content";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type HelpCenterPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; module?: string }>;
};

const helpModules: HelpModule[] = [
  "getting-started",
  "catalog",
  "customers",
  "invoicing",
  "pos",
  "ecommerce",
  "inventory",
  "reports",
  "settings",
];

export async function generateMetadata({ params }: HelpCenterPageProps): Promise<Metadata> {
  const localeParam = (await params).locale;
  const content = marketingContent[(isLocale(localeParam) ? localeParam : "en") as Locale];
  return { title: content.help.eyebrow, description: content.help.description };
}

export default async function HelpCenterPage({ params, searchParams }: HelpCenterPageProps) {
  const localeParam = (await params).locale;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const resolvedSearchParams = await searchParams;
  const query = resolvedSearchParams.q ?? "";
  const moduleParam = resolvedSearchParams.module;
  const selectedModule = helpModules.includes(moduleParam as HelpModule) ? (moduleParam as HelpModule) : undefined;
  const content = marketingContent[locale];
  const labels = helpModuleLabels[locale];
  const articles = searchHelpArticles({ locale, query, module: selectedModule });

  return (
    <MarketingPageShell locale={locale}>
      <section className="px-4 py-16">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[280px_1fr]">
          <aside className="space-y-4">
            <div className="rounded-lg border border-border bg-card p-4">
              <h2 className="font-semibold">{content.nav.help}</h2>
              <div className="mt-4 space-y-1">
                {helpModules.map((moduleKey) => (
                  <Link
                    key={moduleKey}
                    href={buildLocalePath(locale, `/help?module=${moduleKey}`) as Route}
                    className="block rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted"
                  >
                    {labels[moduleKey]}
                  </Link>
                ))}
              </div>
            </div>
          </aside>

          <div className="space-y-8">
            <div className="rounded-lg border border-border bg-card p-8 shadow-xs">
              <p className="text-sm font-semibold uppercase tracking-wide text-primary">{content.help.eyebrow}</p>
              <h1 className="mt-3 text-5xl font-semibold tracking-tight">{content.help.title}</h1>
              <p className="mt-4 max-w-3xl text-muted-foreground">
                {content.help.description}
              </p>
              <form className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Input name="q" defaultValue={query} placeholder={content.help.searchPlaceholder} aria-label={content.help.searchPlaceholder} />
                {selectedModule ? <input type="hidden" name="module" value={selectedModule} /> : null}
                <Button type="submit">{content.help.search}</Button>
              </form>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {articles.map((article) => {
                const translation = article.translations[locale];

                return (
                  <Link key={article.slug} href={buildLocalePath(locale, `/help/${article.slug}`) as Route}>
                    <Card className="h-full border-border bg-card transition-transform hover:border-border-strong">
                      <CardHeader>
                        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                          {labels[article.module]}
                        </p>
                        <CardTitle>{translation.title}</CardTitle>
                        <CardDescription>{translation.summary}</CardDescription>
                      </CardHeader>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </MarketingPageShell>
  );
}
