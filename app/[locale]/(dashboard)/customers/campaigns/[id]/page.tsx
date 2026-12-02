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
import { getAudiencePreview, getCampaign, getRecipientCounts, listProblemRecipients } from "@/features/email-marketing/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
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

  const campaign = await getCampaign(currentTenant.id, id);
  if (!campaign) notFound();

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
        />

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

  const [counts, problems] = await Promise.all([getRecipientCounts(currentTenant.id, campaign.id), listProblemRecipients(currentTenant.id, campaign.id)]);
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
          {problems.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)]">{t("results.noProblems")}</p>
          ) : (
            <TableWrapper>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>{t("results.columns.email")}</TableHeaderCell>
                    <TableHeaderCell>{t("results.columns.status")}</TableHeaderCell>
                    <TableHeaderCell>{t("results.columns.reason")}</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {problems.map((recipient) => (
                    <TableRow key={recipient.id}>
                      <TableCell>{recipient.email}</TableCell>
                      <TableCell>{t(`results.${recipient.status as "failed" | "cancelled"}`)}</TableCell>
                      <TableCell>{t.has(`reasons.${recipient.error}`) ? t(`reasons.${recipient.error}`) : (recipient.error ?? "-")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrapper>
          )}
        </CardContent>
      </Card>

      <CampaignEditor
        tenantId={currentTenant.id}
        campaignId={campaign.id}
        initialName={campaign.name}
        initialDefaultLocale={campaign.defaultLocale}
        initialTranslations={campaign.translations}
        readOnly
      />
    </div>
  );
}
