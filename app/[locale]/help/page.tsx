import type { Metadata } from "next";
import type { Route } from "next";
import Link from "next/link";

import { MarketingPageShell } from "@/components/marketing/marketing-page-shell";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

export const metadata: Metadata = {
  title: "Orodix Help Center",
  description: "Search help articles for invoicing, POS, ecommerce, inventory, reports, and settings.",
};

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
            <div className="rounded-[24px] border border-white/70 bg-white/88 p-4">
              <h2 className="font-semibold">{content.nav.help}</h2>
              <div className="mt-4 space-y-1">
                {helpModules.map((moduleKey) => (
                  <Link
                    key={moduleKey}
                    href={buildLocalePath(locale, `/help?module=${moduleKey}`) as Route}
                    className="block rounded-xl px-3 py-2 text-sm text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                  >
                    {labels[moduleKey]}
                  </Link>
                ))}
              </div>
            </div>
          </aside>

          <div className="space-y-8">
            <div className="rounded-[30px] border border-white/70 bg-white/88 p-8 shadow-panel">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--primary)]">Help Center</p>
              <h1 className="mt-3 text-5xl font-semibold tracking-tight">Operational documentation</h1>
              <p className="mt-4 max-w-3xl text-[var(--muted-foreground)]">
                Search product guidance, workflows, mandatory fields, best practices, and common mistakes.
              </p>
              <form className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Input name="q" defaultValue={query} placeholder="Search documentation" />
                {selectedModule ? <input type="hidden" name="module" value={selectedModule} /> : null}
                <button className="rounded-xl bg-[var(--primary)] px-5 py-2 text-sm font-medium text-white" type="submit">
                  Search
                </button>
              </form>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {articles.map((article) => {
                const translation = article.translations[locale];

                return (
                  <Link key={article.slug} href={buildLocalePath(locale, `/help/${article.slug}`) as Route}>
                    <Card className="h-full border-white/70 bg-white/88 transition-transform hover:-translate-y-0.5">
                      <CardHeader>
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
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
