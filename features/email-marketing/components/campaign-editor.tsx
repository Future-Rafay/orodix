"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { saveCampaignDraftAction } from "@/features/email-marketing/actions";
import type { CampaignTranslation } from "@/features/email-marketing/content";
import { buildLocalePath } from "@/lib/auth/paths";
import { locales, type Locale } from "@/lib/i18n";

type CampaignEditorProps = {
  tenantId: string;
  campaignId?: string;
  initialName?: string;
  initialDefaultLocale?: Locale;
  initialTranslations?: CampaignTranslation[];
  readOnly?: boolean;
};

export function CampaignEditor({ tenantId, campaignId, initialName = "", initialDefaultLocale, initialTranslations = [], readOnly }: CampaignEditorProps) {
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
              <Textarea id={`body-${entry}`} rows={8} value={content[entry].body} disabled={readOnly} onChange={(event) => update(entry, "body", event.target.value)} />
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
