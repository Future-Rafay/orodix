"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { saveCampaignDraftAction } from "@/features/email-marketing/actions";
import { RichEmailEditor } from "@/features/email-marketing/components/rich-email-editor";
import type { CampaignTranslation } from "@/features/email-marketing/content";
import { starterTemplate, starterTemplateKeys, type StarterTemplateKey } from "@/features/email-marketing/templates";
import { buildLocalePath } from "@/lib/auth/paths";
import { locales, type Locale } from "@/lib/i18n";

type CampaignEditorProps = {
  tenantId: string;
  campaignId?: string;
  initialName?: string;
  initialDefaultLocale?: Locale;
  initialTranslations?: CampaignTranslation[];
  readOnly?: boolean;
  tenantName?: string;
  shopUrl?: string;
};

const escapeText = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// Drafts saved before the rich editor are plain text: show them as paragraphs.
const toEditorHtml = (body: string) =>
  /<[a-z][\s\S]*>/i.test(body) || !body
    ? body
    : body.split(/\n{2,}/).map((part) => `<p>${escapeText(part).replace(/\n/g, "<br>")}</p>`).join("");

export function CampaignEditor({ tenantId, campaignId, initialName = "", initialDefaultLocale, initialTranslations = [], readOnly, tenantName = "", shopUrl = "" }: CampaignEditorProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("EmailMarketing");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [name, setName] = useState(initialName);
  const [defaultLocale, setDefaultLocale] = useState<Locale>(initialDefaultLocale ?? locale);
  const [content, setContent] = useState<Record<Locale, { subject: string; body: string }>>(() =>
    Object.fromEntries(
      locales.map((entry) => {
        const existing = initialTranslations.find((translation) => translation.locale === entry);
        return [entry, { subject: existing?.subject ?? "", body: existing?.body ?? "" }];
      }),
    ) as Record<Locale, { subject: string; body: string }>,
  );

  const errorText = (code: string) => (t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.generic"));

  // Remounts the editors so a template replaces their content.
  const [editorVersion, setEditorVersion] = useState(0);

  function applyTemplate(key: StarterTemplateKey) {
    const template = starterTemplate(key, tenantName, shopUrl);
    if (!name.trim() || name === initialName) setName(t(`templates.${key}`));
    setContent((current) => ({ ...current, [defaultLocale]: { subject: template.subject, body: template.body } }));
    setEditorVersion((current) => current + 1);
  }

  function update(entry: Locale, field: "subject" | "body", value: string) {
    setContent((current) => ({ ...current, [entry]: { ...current[entry], [field]: value } }));
  }

  function save() {
    setMessage(null);
    const translations = locales
      .filter((entry) => content[entry].subject.trim() || content[entry].body.trim())
      .map((entry) => ({ locale: entry, subject: content[entry].subject, body: content[entry].body }));

    startTransition(async () => {
      const result = await saveCampaignDraftAction({ locale, tenantId, campaignId, values: { name, defaultLocale, translations } });
      if (!result.ok) {
        setMessage({ tone: "error", text: errorText(result.error) });
        return;
      }
      if (!campaignId && result.data) {
        router.push(buildLocalePath(locale, `/customers/campaigns/${result.data.id}`) as Route);
        return;
      }
      setMessage({ tone: "success", text: t("editor.saved") });
      router.refresh();
    });
  }

  return (
    <Card className="border-white/70 bg-white/88">
      <CardHeader>
        <CardTitle>{t("editor.contentTitle")}</CardTitle>
        <CardDescription>{t("editor.mergeHint", { fields: "{{name}}, {{first_name}}, {{email}}" })}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="campaign-name">{t("editor.name")}</label>
            <Input id="campaign-name" value={name} maxLength={160} disabled={readOnly} placeholder={t("editor.namePlaceholder")} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="campaign-default-locale">{t("editor.defaultLocale")}</label>
            <Select id="campaign-default-locale" value={defaultLocale} disabled={readOnly} onChange={(event) => setDefaultLocale(event.target.value as Locale)}>
              {locales.map((entry) => (
                <option key={entry} value={entry}>{t(`localeOptions.${entry}`)}</option>
              ))}
            </Select>
          </div>
        </div>

        {readOnly ? null : (
          <div className="space-y-2">
            <p className="text-sm font-medium">{t("editor.templates")}</p>
            <div className="flex flex-wrap gap-2">
              {starterTemplateKeys.map((key) => (
                <Button key={key} type="button" size="sm" variant="outline" onClick={() => applyTemplate(key)}>
                  {t(`templates.${key}`)}
                </Button>
              ))}
            </div>
          </div>
        )}

        <p className="text-sm text-[var(--muted-foreground)]">{t("editor.languagesHint")}</p>

        {locales.map((entry) => (
          <div key={entry} className="space-y-3 rounded-2xl border bg-[var(--muted)] p-4">
            <div className="text-sm font-semibold">
              {t(`localeOptions.${entry}`)}
              {entry === defaultLocale ? <span className="ml-2 font-normal text-[var(--muted-foreground)]">({t("editor.defaultBadge")})</span> : null}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor={`subject-${entry}`}>{t("editor.subject")}</label>
              <Input id={`subject-${entry}`} value={content[entry].subject} maxLength={200} disabled={readOnly} onChange={(event) => update(entry, "subject", event.target.value)} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor={`body-${entry}`}>{t("editor.body")}</label>
              <RichEmailEditor
                key={`${entry}-${editorVersion}`}
                id={`body-${entry}`}
                value={toEditorHtml(content[entry].body)}
                disabled={readOnly}
                onChange={(html) => update(entry, "body", html === "<p></p>" ? "" : html)}
              />
              <p className="text-xs text-[var(--muted-foreground)]">{t("editor.bodyHint")}</p>
            </div>
          </div>
        ))}

        {message ? (
          <p className={message.tone === "error" ? "rounded-2xl bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]" : "rounded-2xl bg-[var(--muted)] px-4 py-3 text-sm"}>
            {message.text}
          </p>
        ) : null}

        {readOnly ? null : (
          <Button type="button" onClick={save} disabled={isPending}>
            {isPending ? t("editor.saving") : t("editor.save")}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
