import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Users } from "lucide-react";

import { DataTable } from "@/components/layout/data-table";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { getCustomerLookups } from "@/features/catalog/server/repository";
import { CustomerRowActions } from "@/features/customers/components/customer-row-actions";
import { listCustomers } from "@/features/customers/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type CustomersPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; group?: string; localeFilter?: string; active?: string; reminders?: string }>;
};

export default async function CustomersPage({ params, searchParams }: CustomersPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { q, group, localeFilter, active, reminders } = (await searchParams) ?? {};
  const t = await getTranslations("Customers.list");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const [{ customerGroups, paymentTerms }, customers] = await Promise.all([
    getCustomerLookups(currentTenant.id),
    listCustomers({
      tenantId: currentTenant.id,
      search: q,
      customerGroupId: group,
      locale: localeFilter,
      activeState: active,
      remindersDisabled: reminders,
    }),
  ]);

  const customerGroupMap = new Map(customerGroups.map((entry) => [entry.id, entry]));
  const paymentTermMap = new Map(paymentTerms.map((entry) => [entry.id, entry]));
  const hasActiveFilters = Boolean(q || group || localeFilter || active || reminders);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <Link href={buildLocalePath(locale, "/customers/new") as Route} className={buttonVariants()}>
            {t("create")}
          </Link>
        }
      />
      <DataTableToolbar
        placeholder={t("searchPlaceholder")}
        searchValue={q}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: customers.length })}
        resetHref={hasActiveFilters ? buildLocalePath(locale, "/customers") : undefined}
        resetLabel={hasActiveFilters ? t("filters.reset") : undefined}
        filters={
          <>
            <Select name="group" defaultValue={group ?? ""}>
              <option value="">{t("filters.allGroups")}</option>
              {customerGroups.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </Select>
            <Select name="localeFilter" defaultValue={localeFilter ?? ""}>
              <option value="">{t("filters.allLocales")}</option>
              <option value="en">{t("localeOptions.en")}</option>
              <option value="de">{t("localeOptions.de")}</option>
              <option value="fr">{t("localeOptions.fr")}</option>
            </Select>
            <Select name="active" defaultValue={active ?? ""}>
              <option value="">{t("filters.allStates")}</option>
              <option value="active">{t("states.active")}</option>
              <option value="inactive">{t("states.inactive")}</option>
            </Select>
            <Select name="reminders" defaultValue={reminders ?? ""}>
              <option value="">{t("filters.allReminderStates")}</option>
              <option value="yes">{t("filters.remindersDisabled")}</option>
              <option value="no">{t("filters.remindersEnabled")}</option>
            </Select>
          </>
        }
      />
      <DataTable
        data={customers}
        rowKey={(customer) => customer.id}
        rowActions={(customer) => (
          <CustomerRowActions tenantId={currentTenant.id} customerId={customer.id} isActive={customer.is_active} />
        )}
        emptyState={
          <EmptyState
            icon={<Users />}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
            action={
              <Link href={buildLocalePath(locale, "/customers/new") as Route} className={buttonVariants()}>
                {t("create")}
              </Link>
            }
          />
        }
        columns={[
          {
            key: "customer",
            header: t("columns.customer"),
            mobile: "title",
            cell: (customer) => (
              <div className="min-w-0">
                <Link href={buildLocalePath(locale, `/customers/${customer.id}`) as Route} className="font-medium hover:underline">
                  {customer.display_name}
                </Link>
                {customer.legal_name && customer.legal_name !== customer.display_name ? (
                  <div className="text-sm font-normal text-muted-foreground">{customer.legal_name}</div>
                ) : null}
              </div>
            ),
          },
          { key: "code", header: t("columns.code"), className: "whitespace-nowrap", cell: (customer) => customer.customer_code },
          { key: "email", header: t("columns.email"), cell: (customer) => customer.email || "-" },
          { key: "phone", header: t("columns.phone"), className: "hidden xl:table-cell whitespace-nowrap", cell: (customer) => customer.phone || "-" },
          {
            key: "group",
            header: t("columns.group"),
            className: "hidden 2xl:table-cell",
            mobile: "hidden",
            cell: (customer) => customerGroupMap.get(customer.customer_group_id)?.name ?? "-",
          },
          { key: "locale", header: t("columns.locale"), className: "hidden xl:table-cell", mobile: "hidden", cell: (customer) => customer.preferred_locale.toUpperCase() },
          {
            key: "terms",
            header: t("columns.terms"),
            className: "hidden 2xl:table-cell",
            mobile: "hidden",
            cell: (customer) => paymentTermMap.get(customer.default_payment_terms_id)?.name ?? "-",
          },
          {
            key: "discount",
            header: t("columns.discount"),
            align: "right",
            className: "hidden min-[1800px]:table-cell",
            mobile: "hidden",
            cell: (customer) => `${customer.default_discount_percent}%`,
          },
          {
            key: "active",
            header: t("columns.active"),
            mobile: "badge",
            cell: (customer) => (
              <StatusBadge status={customer.is_active ? "active" : "warning"} label={customer.is_active ? t("states.active") : t("states.inactive")} />
            ),
          },
        ]}
      />
    </div>
  );
}
