import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { listCampaigns } from "@/features/email-marketing/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatDate, formatNumber } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type CampaignsPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
};

const statusTone = { draft: "draft", sending: "info", sent: "paid" } as const;

export default async function CampaignsPage({ params, searchParams }: CampaignsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { q } = (await searchParams) ?? {};
  const t = await getTranslations("EmailMarketing");
  const { currentTenant, currentMembershipRole } = await requireCurrentTenantContext(locale);
  const canManage = ["owner", "admin", "manager"].includes(currentMembershipRole);
  const campaigns = await listCampaigns(currentTenant.id, q);
  const createLink = canManage ? (
    <Link href={buildLocalePath(locale, "/customers/campaigns/new") as Route} className={buttonVariants()}>
      {t("list.create")}
    </Link>
  ) : null;

  return (
    <div className="space-y-6">
      <PageHeader title={t("list.title")} description={t("list.description")} action={createLink} />
      <DataTableToolbar
        placeholder={t("list.searchPlaceholder")}
        searchValue={q}
        submitLabel={t("list.apply")}
        summary={t("list.summary", { count: campaigns.length })}
        resetHref={buildLocalePath(locale, "/customers/campaigns")}
        resetLabel={t("list.reset")}
      />
      {campaigns.length === 0 ? (
        <EmptyState title={t("list.emptyTitle")} description={t("list.emptyDescription")} action={createLink} />
      ) : (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{t("list.columns.name")}</TableHeaderCell>
                <TableHeaderCell>{t("list.columns.status")}</TableHeaderCell>
                <TableHeaderCell>{t("list.columns.languages")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("list.columns.recipients")}</TableHeaderCell>
                <TableHeaderCell>{t("list.columns.date")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {campaigns.map((campaign) => (
                <TableRow key={campaign.id}>
                  <TableCell>
                    <Link href={buildLocalePath(locale, `/customers/campaigns/${campaign.id}`) as Route} className="font-medium text-[var(--primary)]">
                      {campaign.name}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={statusTone[campaign.status]} label={t(`status.${campaign.status}`)} />
                  </TableCell>
                  <TableCell>{campaign.locales.map((entry) => entry.toUpperCase()).join(", ") || "-"}</TableCell>
                  <TableCell className="numeric-cell">{formatNumber(campaign.recipientCount, locale)}</TableCell>
                  <TableCell>{formatDate(campaign.sentAt ?? campaign.createdAt, locale)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrapper>
      )}
    </div>
  );
}
