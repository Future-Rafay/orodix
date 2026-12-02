import { getTranslations } from "next-intl/server";

import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { PageHeader } from "@/components/layout/page-header";
import { Select } from "@/components/ui/select";
import { CustomerGroupPricingManager } from "@/features/customers/components/customer-group-pricing-manager";
import {
  listCustomerGroupItemPrices,
  listCustomerGroups,
  listPricingRuleItems,
} from "@/features/customers/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type PricingRulesPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; group?: string; active?: string }>;
};

export default async function PricingRulesPage({ params, searchParams }: PricingRulesPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { q, group, active } = (await searchParams) ?? {};
  const t = await getTranslations("Customers.pricingRules");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const [groups, items, priceRules] = await Promise.all([
    listCustomerGroups({ tenantId: currentTenant.id, activeState: active }),
    listPricingRuleItems({ tenantId: currentTenant.id, activeOnly: true }),
    listCustomerGroupItemPrices({ tenantId: currentTenant.id, customerGroupId: group }),
  ]);
  const searchTerm = q?.trim().toLowerCase();
  const filteredRules = !searchTerm
    ? priceRules
    : priceRules.filter((rule) => {
        const groupName = groups.find((entry) => entry.id === rule.customer_group_id)?.name?.toLowerCase() ?? "";
        const item = items.find((entry) => entry.id === rule.item_id);
        const itemLabels = item
          ? [item.sku, item.name_translations.en, item.name_translations.de ?? "", item.name_translations.fr ?? ""]
              .join(" ")
              .toLowerCase()
          : "";
        return groupName.includes(searchTerm) || itemLabels.includes(searchTerm);
      });

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <DataTableToolbar
        placeholder={t("searchPlaceholder")}
        searchValue={q}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: filteredRules.length })}
        resetHref={buildLocalePath(locale, "/customers/pricing-rules")}
        resetLabel={t("filters.reset")}
        filters={
          <>
            <Select name="active" defaultValue={active ?? ""}>
              <option value="">{t("filters.allStates")}</option>
              <option value="active">{t("states.active")}</option>
              <option value="inactive">{t("states.inactive")}</option>
            </Select>
            <Select name="group" defaultValue={group ?? ""}>
              <option value="">{t("filters.selectGroup")}</option>
              {groups.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </Select>
          </>
        }
      />
      <CustomerGroupPricingManager
        tenantId={currentTenant.id}
        groups={groups}
        items={items}
        priceRules={filteredRules}
        selectedGroupId={group}
      />
    </div>
  );
}
