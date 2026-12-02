import type { Metadata } from "next";
import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { MarketingPageShell } from "@/components/marketing/marketing-page-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getHelpArticle, helpModuleLabels } from "@/features/help/content";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type HelpArticlePageProps = {
  params: Promise<{ locale: string; slug: string }>;
};

function SectionList({ title, items, ordered = false }: { title: string; items: string[]; ordered?: boolean }) {
  const List = ordered ? "ol" : "ul";

  return (
    <section className="space-y-3">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <List className="space-y-2">
        {items.map((item) => (
          <li key={item} className="rounded-2xl border border-[var(--border)] bg-white px-4 py-3 text-sm leading-6 text-[var(--muted-foreground)]">
            {item}
          </li>
        ))}
      </List>
    </section>
  );
}

export async function generateMetadata({ params }: HelpArticlePageProps): Promise<Metadata> {
  const { locale: localeParam, slug } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const article = getHelpArticle(slug);

  if (!article) {
    return {};
  }

  return {
    title: `${article.translations[locale].title} | Orodix Help`,
    description: article.translations[locale].summary,
  };
}

export default async function HelpArticlePage({ params }: HelpArticlePageProps) {
  const { locale: localeParam, slug } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const article = getHelpArticle(slug);

  if (!article) {
    notFound();
  }

  const translation = article.translations[locale];
  const labels = helpModuleLabels[locale];

  return (
    <MarketingPageShell locale={locale}>
      <article className="px-4 py-16">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[280px_1fr]">
          <aside className="space-y-4">
            <Link href={buildLocalePath(locale, "/help") as Route} className="text-sm font-medium text-[var(--primary)]">
              Help Center
            </Link>
            <Card className="border-white/70 bg-white/88">
              <CardHeader>
                <CardTitle>Related</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {article.related.map((relatedSlug) => {
                  const related = getHelpArticle(relatedSlug);
                  if (!related) {
                    return null;
                  }

                  return (
                    <Link
                      key={relatedSlug}
                      href={buildLocalePath(locale, `/help/${relatedSlug}`) as Route}
                      className="block rounded-xl bg-[var(--muted)] px-3 py-2 text-sm"
                    >
                      {related.translations[locale].title}
                    </Link>
                  );
                })}
              </CardContent>
            </Card>
          </aside>

          <div className="space-y-10 rounded-[30px] border border-white/70 bg-white/90 p-8 shadow-panel">
            <div className="space-y-4">
              <Badge variant="info">{labels[article.module]}</Badge>
              <h1 className="text-5xl font-semibold tracking-tight">{translation.title}</h1>
              <p className="text-lg leading-8 text-[var(--muted-foreground)]">{translation.summary}</p>
            </div>

            <section className="space-y-3">
              <h2 className="text-2xl font-semibold">Overview</h2>
              <p className="leading-8 text-[var(--muted-foreground)]">{translation.overview}</p>
            </section>
            <SectionList title="Key concepts" items={translation.concepts} />
            <SectionList title="Main features" items={translation.features} />
            <section className="space-y-3">
              <h2 className="text-2xl font-semibold">Data model explanation</h2>
              <p className="leading-8 text-[var(--muted-foreground)]">{translation.dataModel}</p>
            </section>
            <SectionList title="Workflow" items={translation.workflow} ordered />
            <SectionList title="Mandatory fields" items={translation.mandatoryFields} />
            <SectionList title="Optional fields" items={translation.optionalFields} />
            <SectionList title="Best practices" items={translation.bestPractices} />
            <SectionList title="Common mistakes" items={translation.commonMistakes} />
          </div>
        </div>
      </article>
    </MarketingPageShell>
  );
}
