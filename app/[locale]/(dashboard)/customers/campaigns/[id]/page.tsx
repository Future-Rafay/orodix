import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { getCustomerLookups } from "@/features/catalog/server/repository";
import { CampaignEditor } from "@/features/email-marketing/components/campaign-editor";
import { CampaignSendPanel } from "@/features/email-marketing/components/campaign-send-panel";
import { DeleteCampaignButton } from "@/features/email-marketing/components/delete-campaign-button";
import { audienceSchema } from "@/features/email-marketing/schemas";
import { DuplicateCampaignButton, ExcludeRecipientButton } from "@/features/email-marketing/components/campaign-actions";
import { formatPostalAddress, pickTranslation, renderCampaignEmail } from "@/features/email-marketing/content";
import { getAudiencePreview, getCampaign, getRecipientCounts, getTenantSenderInfo, listRecipients } from "@/features/email-marketing/server/repository";
import { loadCurrentTenantContext, requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { formatDate, formatNumber } from "@/lib/format";
import { isLocale, locales, type Locale } from "@/lib/i18n";

type CampaignPageProps = {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ group?: string; audienceLocale?: string }>;
};

const statusTone = { draft: "draft", sending: "info", sent: "paid" } as const;

export default async function CampaignPage({ params, searchParams }: CampaignPageProps) {
  const { locale: localeParam, id } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const query = (await searchParams) ?? {};
  const t = await getTranslations("EmailMarketing");
  const { currentTenant, currentMembershipRole } = await requireCurrentTenantContext(locale);
  const canManage = ["owner", "admin", "manager"].includes(currentMembershipRole);

  const [campaign, senderTenant, { currentUserName, currentUserEmail }] = await Promise.all([
    getCampaign(currentTenant.id, id),
    getTenantSenderInfo(currentTenant.id),
    loadCurrentTenantContext(),
  ]);
  if (!campaign) notFound();

  // Preview uses the viewer's own name and email in the personal fields, like the test email.
  const previewTranslation = pickTranslation(campaign.translations, locale, campaign.defaultLocale);
  const preview = previewTranslation
    ? renderCampaignEmail({
        translation: previewTranslation,
        recipient: { name: currentUserName ?? null, email: currentUserEmail ?? "" },
        sender: { tenantName: senderTenant?.name ?? currentTenant.name, postalAddress: senderTenant ? formatPostalAddress(senderTenant) : null },
        unsubscribeUrl: "#",
      })
    : null;
  const previewCard = (
    <Card className="border-white/70 bg-white/88">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <CardTitle>{t("detail.preview")}</CardTitle>
          <CardDescription>{preview ? t("detail.previewHint", { subject: preview.subject }) : t("detail.previewEmpty")}</CardDescription>
        </div>
        {canManage ? <DuplicateCampaignButton tenantId={currentTenant.id} campaignId={campaign.id} /> : null}
      </CardHeader>
      {preview ? (
        <CardContent>
          <iframe title={t("detail.preview")} srcDoc={preview.html} sandbox="" className="h-[560px] w-full rounded-2xl border bg-white" />
        </CardContent>
      ) : null}
    </Card>
  );

  const header = (
    <PageHeader
      title={campaign.name}
      description={t("detail.description")}
      action={<StatusBadge status={statusTone[campaign.status]} label={t(`status.${campaign.status}`)} />}
    />
  );

  if (campaign.status === "draft") {
    const parsedFilters = audienceSchema.safeParse({ customerGroupId: query.group ?? "", locale: query.audienceLocale ?? "" });
    const filters = parsedFilters.success ? parsedFilters.data : {};
    const [{ customerGroups }, audience] = await Promise.all([getCustomerLookups(currentTenant.id), getAudiencePreview(currentTenant.id, filters)]);

    return (
      <div className="space-y-6">
        {header}
        <CampaignEditor
          tenantId={currentTenant.id}
          campaignId={campaign.id}
          initialName={campaign.name}
          initialDefaultLocale={campaign.defaultLocale}
          initialTranslations={campaign.translations}
          readOnly={!canManage}
          tenantName={senderTenant?.name ?? currentTenant.name}
          shopUrl={senderTenant?.website ?? ""}
        />

        {previewCard}

        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("audience.title")}</CardTitle>
            <CardDescription>{t("audience.consentNote", { consented: audience.consentedTotal, active: audience.activeTotal })}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form method="get" className="flex flex-wrap items-center gap-2">
              <Select name="group" defaultValue={filters.customerGroupId ?? ""}>
                <option value="">{t("audience.allGroups")}</option>
                {customerGroups.map((group) => (
                  <option key={group.id} value={group.id}>{group.name}</option>
                ))}
              </Select>
              <Select name="audienceLocale" defaultValue={filters.locale ?? ""}>
                <option value="">{t("audience.allLanguages")}</option>
                {locales.map((entry) => (
                  <option key={entry} value={entry}>{t(`localeOptions.${entry}`)}</option>
                ))}
              </Select>
              <Button type="submit" variant="secondary">{t("audience.apply")}</Button>
            </form>
            <p className="text-sm font-medium">{t("audience.count", { count: audience.count })}</p>
            {audience.sample.length ? (
              <ul className="space-y-1 text-sm text-[var(--muted-foreground)]">
                {audience.sample.map((customer) => (
                  <li key={customer.id}>{customer.display_name} · {customer.email}</li>
                ))}
                {audience.count > audience.sample.length ? <li>{t("audience.more", { count: audience.count - audience.sample.length })}</li> : null}
              </ul>
            ) : null}
            {canManage ? (
              <CampaignSendPanel tenantId={currentTenant.id} campaignId={campaign.id} mode="draft" audienceCount={audience.count} filters={filters} />
            ) : (
              <p className="text-sm text-[var(--muted-foreground)]">{t("send.notManager")}</p>
            )}
          </CardContent>
        </Card>

        {canManage ? (
          <Card className="border-[var(--danger-soft)] bg-white/88">
            <CardHeader>
              <CardTitle>{t("danger.title")}</CardTitle>
              <CardDescription>{t("danger.description")}</CardDescription>
            </CardHeader>
            <CardContent>
              <DeleteCampaignButton tenantId={currentTenant.id} campaignId={campaign.id} />
            </CardContent>
          </Card>
        ) : null}
      </div>
    );
  }

  const [counts, recipients] = await Promise.all([getRecipientCounts(currentTenant.id, campaign.id), listRecipients(currentTenant.id, campaign.id)]);
  const countKeys = ["sent", "pending", "failed", "cancelled"] as const;

  return (
    <div className="space-y-6">
      {header}
      <section className="grid gap-4 md:grid-cols-4">
        {countKeys.map((key) => (
          <Card key={key} className="border-white/70 bg-white/88">
            <CardHeader className="pb-3">
              <CardDescription>{t(`results.${key}`)}</CardDescription>
              <CardTitle className="text-3xl font-semibold tracking-tight">{formatNumber(counts[key], locale)}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </section>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("results.title")}</CardTitle>
          <CardDescription>
            {campaign.sentAt ? t("results.sentOn", { date: formatDate(campaign.sentAt, locale) }) : t("results.inProgress")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {canManage && (counts.failed > 0 || counts.pending > 0) ? (
            <>
              <p className="text-sm text-[var(--muted-foreground)]">{t("send.resumeHint")}</p>
              <CampaignSendPanel tenantId={currentTenant.id} campaignId={campaign.id} mode="resume" />
            </>
          ) : null}
          {recipients.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)]">{t("results.noRecipients")}</p>
          ) : (
            <TableWrapper>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>{t("results.columns.email")}</TableHeaderCell>
                    <TableHeaderCell>{t("results.columns.status")}</TableHeaderCell>
                    <TableHeaderCell>{t("results.columns.reason")}</TableHeaderCell>
                    <TableHeaderCell>{t("results.columns.actions")}</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {recipients.map((recipient) => (
                    <TableRow key={recipient.id}>
                      <TableCell>
                        <div className="font-medium">{recipient.name ?? "-"}</div>
                        <div className="text-sm text-[var(--muted-foreground)]">{recipient.email}</div>
                      </TableCell>
                      <TableCell>{t(`results.${recipient.status as "sent" | "pending" | "failed" | "cancelled"}`)}</TableCell>
                      <TableCell>{recipient.error ? (t.has(`reasons.${recipient.error}`) ? t(`reasons.${recipient.error}`) : recipient.error) : "-"}</TableCell>
                      <TableCell>
                        {canManage && recipient.status === "failed" ? (
                          <ExcludeRecipientButton tenantId={currentTenant.id} campaignId={campaign.id} recipientId={recipient.id} email={recipient.email} />
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrapper>
          )}
        </CardContent>
      </Card>

      {previewCard}
    </div>
  );
}
