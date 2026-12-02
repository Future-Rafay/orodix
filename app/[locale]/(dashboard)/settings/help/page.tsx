import type { Route } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { helpArticles, helpModuleLabels } from "@/features/help/content";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type HelpEditorPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function HelpEditorPage({ params }: HelpEditorPageProps) {
  const localeParam = (await params).locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  await requireCurrentTenantContext(locale);
  const labels = helpModuleLabels[locale];
  const firstArticle = helpArticles[0];
  const firstTranslation = firstArticle.translations[locale];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Help editor"
        description="Review the documentation structure that can be moved into database-backed help_articles and help_article_translations."
        action={
          <Link href={buildLocalePath(locale, "/help") as Route} className="rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-medium text-white">
            Open public help
          </Link>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>Article inventory</CardTitle>
            <CardDescription>Seeded examples by module and locale.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {helpArticles.map((article) => (
              <Link
                key={article.slug}
                href={buildLocalePath(locale, `/help/${article.slug}`) as Route}
                className="block rounded-2xl border border-[var(--border)] bg-white px-4 py-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium">{article.translations[locale].title}</span>
                  <Badge variant="soft">{labels[article.module]}</Badge>
                </div>
                <p className="mt-2 text-sm text-[var(--muted-foreground)]">{article.translations[locale].summary}</p>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>Editor scaffold</CardTitle>
            <CardDescription>This non-mutating form documents the intended admin editor fields for the v9 content model.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4">
              <Input defaultValue={firstTranslation.title} aria-label="Title" />
              <Input defaultValue={firstArticle.slug} aria-label="Slug" />
              <Input defaultValue={firstArticle.module} aria-label="Module" />
              <Textarea defaultValue={firstTranslation.overview} aria-label="Overview" />
              <Textarea defaultValue={firstTranslation.workflow.join("\n")} aria-label="Workflow" />
              <Textarea defaultValue={firstTranslation.bestPractices.join("\n")} aria-label="Best practices" />
              <p className="rounded-2xl bg-[var(--muted)] p-4 text-sm text-[var(--muted-foreground)]">
                Persistence is intentionally reserved for the database-backed help editor workflow. The SQL schema is included in migration 014.
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
