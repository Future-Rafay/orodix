import { getTranslations } from "next-intl/server";
import { ArrowLeftRight } from "lucide-react";

import { ContextHelpLink } from "@/components/help/context-help-link";
import { DataTable } from "@/components/layout/data-table";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Select } from "@/components/ui/select";
import { StockAdjustmentForm } from "@/features/inventory/components/stock-adjustment-form";
import { getInventoryLookups, listInventoryAdjustments } from "@/features/inventory/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatDate } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type InventoryAdjustmentsPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; branch?: string; location?: string }>;
};

function getSignedQuantity(value: number) {
  return value > 0 ? `+${value}` : `${value}`;
}

export default async function InventoryAdjustmentsPage({ params, searchParams }: InventoryAdjustmentsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { q, branch, location } = (await searchParams) ?? {};
  const t = await getTranslations("Inventory.adjustments");
  const { currentTenant, currentBranch } = await requireCurrentTenantContext(locale);
  const [lookups, adjustments] = await Promise.all([
    getInventoryLookups(currentTenant.id),
    listInventoryAdjustments({
      tenantId: currentTenant.id,
      branchId: branch,
      locationId: location,
      search: q,
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ContextHelpLink locale={locale} articleSlug="inventory-stock-movements" />
          </div>
        }
      />

      <StockAdjustmentForm
        tenantId={currentTenant.id}
        branches={lookups.branches}
        locations={lookups.locations}
        items={lookups.items}
        defaultBranchId={currentBranch?.id}
      />

      <DataTableToolbar
        placeholder={t("searchPlaceholder")}
        searchValue={q}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: adjustments.length })}
        resetHref={q || branch || location ? buildLocalePath(locale, "/inventory/adjustments") : undefined}
        resetLabel={q || branch || location ? t("filters.reset") : undefined}
        filters={
          <>
            <Select name="branch" defaultValue={branch ?? ""}>
              <option value="">{t("filters.allBranches")}</option>
              {lookups.branches.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </Select>
            <Select name="location" defaultValue={location ?? ""}>
              <option value="">{t("filters.allLocations")}</option>
              {lookups.locations.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </Select>
          </>
        }
      />

      <DataTable
        data={adjustments}
        rowKey={(adjustment) => adjustment.id}
        emptyState={<EmptyState icon={<ArrowLeftRight />} title={t("emptyTitle")} description={t("emptyDescription")} />}
        columns={[
          {
            key: "item",
            header: t("columns.item"),
            mobile: "title",
            cell: (adjustment) => (
              <div className="min-w-0">
                <div className="font-medium">
                  {adjustment.item?.name_translations?.[locale] || adjustment.item?.name_translations?.en || adjustment.item?.sku || "-"}
                </div>
                <div className="text-sm font-normal text-muted-foreground">{adjustment.item?.sku ?? adjustment.unit_snapshot}</div>
              </div>
            ),
          },
          { key: "branch", header: t("columns.branch"), className: "hidden lg:table-cell", cell: (adjustment) => adjustment.branch?.name ?? "-" },
          { key: "location", header: t("columns.location"), cell: (adjustment) => adjustment.location?.name ?? t("form.unassigned") },
          { key: "reason", header: t("columns.reason"), cell: (adjustment) => String(adjustment.metadata?.reason ?? "-") },
          {
            key: "quantity",
            header: t("columns.quantity"),
            align: "right",
            mobile: "badge",
            cell: (adjustment) => {
              const delta = Number(adjustment.quantity_delta);
              return <span className={delta < 0 ? "font-medium text-danger tabular-nums" : "font-medium text-success tabular-nums"}>{getSignedQuantity(delta)}</span>;
            },
          },
          { key: "postedAt", header: t("columns.postedAt"), className: "whitespace-nowrap", cell: (adjustment) => formatDate(adjustment.created_at, locale) },
        ]}
      />
    </div>
  );
}
