import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Megaphone } from "lucide-react";

import { DataTable } from "@/components/layout/data-table";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { buttonVariants } from "@/components/ui/button";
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
        resetHref={q ? buildLocalePath(locale, "/customers/campaigns") : undefined}
        resetLabel={q ? t("list.reset") : undefined}
      />
      <DataTable
        data={campaigns}
        rowKey={(campaign) => campaign.id}
        emptyState={<EmptyState icon={<Megaphone />} title={t("list.emptyTitle")} description={t("list.emptyDescription")} action={createLink} />}
        columns={[
          {
            key: "name",
            header: t("list.columns.name"),
            mobile: "title",
            cell: (campaign) => (
              <Link href={buildLocalePath(locale, `/customers/campaigns/${campaign.id}`) as Route} className="font-medium hover:underline">
                {campaign.name}
              </Link>
            ),
          },
          {
            key: "status",
            header: t("list.columns.status"),
            mobile: "badge",
            cell: (campaign) => <StatusBadge status={statusTone[campaign.status]} label={t(`status.${campaign.status}`)} />,
          },
          { key: "languages", header: t("list.columns.languages"), cell: (campaign) => campaign.locales.map((entry) => entry.toUpperCase()).join(", ") || "-" },
          { key: "recipients", header: t("list.columns.recipients"), align: "right", cell: (campaign) => formatNumber(campaign.recipientCount, locale) },
          { key: "date", header: t("list.columns.date"), className: "whitespace-nowrap", cell: (campaign) => formatDate(campaign.sentAt ?? campaign.createdAt, locale) },
        ]}
      />
    </div>
  );
}
