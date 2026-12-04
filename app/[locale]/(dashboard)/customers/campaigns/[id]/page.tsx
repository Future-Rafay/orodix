import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { DataTable } from "@/components/layout/data-table";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { StatusBadge } from "@/components/layout/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { getCustomerLookups } from "@/features/catalog/server/repository";
import { CampaignEditor } from "@/features/email-marketing/components/campaign-editor";
import { CampaignSendPanel } from "@/features/email-marketing/components/campaign-send-panel";
import { DeleteCampaignButton } from "@/features/email-marketing/components/delete-campaign-button";
import { audienceSchema } from "@/features/email-marketing/schemas";
import { DuplicateCampaignButton, ExcludeRecipientButton } from "@/features/email-marketing/components/campaign-actions";
import { formatPostalAddress, pickTranslation, renderCampaignEmail } from "@/features/email-marketing/content";
import { getAudiencePreview, getCampaign, getRecipientCounts, getTenantSenderInfo, listRecipients } from "@/features/email-marketing/server/repository";
import { loadCurrentTenantContext, requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatDate, formatNumber } from "@/lib/format";
import { isLocale, locales, type Locale } from "@/lib/i18n";

type CampaignPageProps = {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ group?: string; audienceLocale?: string }>;
};

const recipientTone = { sent: "paid", pending: "info", failed: "error", cancelled: "draft" } as const;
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
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <CardTitle>{t("detail.preview")}</CardTitle>
          <CardDescription>{preview ? t("detail.previewHint", { subject: preview.subject }) : t("detail.previewEmpty")}</CardDescription>
        </div>
        {canManage ? <DuplicateCampaignButton tenantId={currentTenant.id} campaignId={campaign.id} /> : null}
      </CardHeader>
      {preview ? (
        <CardContent>
          <iframe title={t("detail.preview")} srcDoc={preview.html} sandbox="" className="h-[560px] w-full rounded-md border border-border bg-card" />
        </CardContent>
      ) : null}
    </Card>
  );

  const header = (
    <PageHeader
      back={{ href: buildLocalePath(locale, "/customers/campaigns"), label: t("list.title") }}
      title={campaign.name}
      meta={<StatusBadge status={statusTone[campaign.status]} label={t(`status.${campaign.status}`)} />}
      description={t("detail.description")}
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

        <Card>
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
              <ul className="space-y-1 text-sm text-muted-foreground">
                {audience.sample.map((customer) => (
                  <li key={customer.id}>{customer.display_name} · {customer.email}</li>
                ))}
                {audience.count > audience.sample.length ? <li>{t("audience.more", { count: audience.count - audience.sample.length })}</li> : null}
              </ul>
            ) : null}
            {canManage ? (
              <CampaignSendPanel tenantId={currentTenant.id} campaignId={campaign.id} mode="draft" audienceCount={audience.count} filters={filters} />
            ) : (
              <p className="text-sm text-muted-foreground">{t("send.notManager")}</p>
            )}
          </CardContent>
        </Card>

        {canManage ? (
          <Card className="border-danger/40">
            <CardHeader>
              <CardTitle className="text-danger">{t("danger.title")}</CardTitle>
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
      <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {countKeys.map((key) => (
          <StatCard
            key={key}
            label={t(`results.${key}`)}
            value={formatNumber(counts[key], locale)}
            tone={key === "failed" && counts.failed > 0 ? "danger" : "default"}
          />
        ))}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>{t("results.title")}</CardTitle>
          <CardDescription>
            {campaign.sentAt ? t("results.sentOn", { date: formatDate(campaign.sentAt, locale) }) : t("results.inProgress")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {canManage && (counts.failed > 0 || counts.pending > 0) ? (
            <>
              <p className="text-sm text-muted-foreground">{t("send.resumeHint")}</p>
              <CampaignSendPanel tenantId={currentTenant.id} campaignId={campaign.id} mode="resume" />
            </>
          ) : null}
          {recipients.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("results.noRecipients")}</p>
          ) : (
            <DataTable
              data={recipients}
              rowKey={(recipient) => recipient.id}
              rowActions={(recipient) =>
                canManage && recipient.status === "failed" ? (
                  <ExcludeRecipientButton tenantId={currentTenant.id} campaignId={campaign.id} recipientId={recipient.id} email={recipient.email} />
                ) : null
              }
              columns={[
                {
                  key: "email",
                  header: t("results.columns.email"),
                  mobile: "title",
                  cell: (recipient) => (
                    <div className="min-w-0">
                      <div className="font-medium">{recipient.name ?? "-"}</div>
                      <div className="truncate text-sm font-normal text-muted-foreground">{recipient.email}</div>
                    </div>
                  ),
                },
                {
                  key: "status",
                  header: t("results.columns.status"),
                  mobile: "badge",
                  cell: (recipient) => (
                    <StatusBadge
                      status={recipientTone[recipient.status as keyof typeof recipientTone] ?? "draft"}
                      label={t(`results.${recipient.status as "sent" | "pending" | "failed" | "cancelled"}`)}
                    />
                  ),
                },
                {
                  key: "reason",
                  header: t("results.columns.reason"),
                  cell: (recipient) => (recipient.error ? (t.has(`reasons.${recipient.error}`) ? t(`reasons.${recipient.error}`) : recipient.error) : "-"),
                },
              ]}
            />
          )}
        </CardContent>
      </Card>

      {previewCard}
    </div>
  );
}
