import type { Metadata } from "next";
import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { MarketingPageShell } from "@/components/marketing/marketing-page-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getHelpArticle, helpModuleLabels } from "@/features/help/content";
import { marketingContent } from "@/features/marketing/content";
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
          <li key={item} className="rounded-md border border-border bg-card px-4 py-3 text-sm leading-6 text-muted-foreground">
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
    title: `${article.translations[locale].title} | ${marketingContent[locale].help.eyebrow}`,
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
  const help = marketingContent[locale].help;

  return (
    <MarketingPageShell locale={locale}>
      <article className="px-4 py-16">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[280px_1fr]">
          <aside className="space-y-4">
            <Link href={buildLocalePath(locale, "/help") as Route} className="text-sm font-medium text-primary">
              Help Center
            </Link>
            <Card>
              <CardHeader>
                <CardTitle>{help.related}</CardTitle>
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
                      className="block rounded-md bg-muted px-3 py-2 text-sm"
                    >
                      {related.translations[locale].title}
                    </Link>
                  );
                })}
              </CardContent>
            </Card>
          </aside>

          <div className="space-y-10 rounded-lg border border-border bg-card p-8 shadow-xs">
            <div className="space-y-4">
              <Badge variant="info">{labels[article.module]}</Badge>
              <h1 className="text-5xl font-semibold tracking-tight">{translation.title}</h1>
              <p className="text-lg leading-8 text-muted-foreground">{translation.summary}</p>
            </div>

            <section className="space-y-3">
              <h2 className="text-2xl font-semibold">{help.overview}</h2>
              <p className="leading-8 text-muted-foreground">{translation.overview}</p>
            </section>
            <SectionList title={help.concepts} items={translation.concepts} />
            <SectionList title={help.features} items={translation.features} />
            <section className="space-y-3">
              <h2 className="text-2xl font-semibold">{help.dataModel}</h2>
              <p className="leading-8 text-muted-foreground">{translation.dataModel}</p>
            </section>
            <SectionList title="Workflow" items={translation.workflow} ordered />
            <SectionList title={help.mandatoryFields} items={translation.mandatoryFields} />
            <SectionList title={help.optionalFields} items={translation.optionalFields} />
            <SectionList title={help.bestPractices} items={translation.bestPractices} />
            <SectionList title={help.commonMistakes} items={translation.commonMistakes} />
          </div>
        </div>
      </article>
    </MarketingPageShell>
  );
}
