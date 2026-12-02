import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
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

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border bg-[var(--muted)] px-3 py-2 text-sm text-[var(--muted-foreground)]">
              {t("summary", { count: customers.length })}
            </span>
            <Link href={buildLocalePath(locale, "/customers/new") as Route} className={buttonVariants()}>
              {t("create")}
            </Link>
          </div>
        }
      />
      <DataTableToolbar
        placeholder={t("searchPlaceholder")}
        searchValue={q}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: customers.length })}
        resetHref={buildLocalePath(locale, "/customers")}
        resetLabel={t("filters.reset")}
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
        actions={
          <Link href={buildLocalePath(locale, "/customers/new") as Route} className={buttonVariants()}>
            {t("create")}
          </Link>
        }
      />
      {customers.length === 0 ? (
        <EmptyState
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Link
              href={buildLocalePath(locale, "/customers/new") as Route}
              className={buttonVariants({ variant: "secondary" })}
            >
              {t("create")}
            </Link>
          }
        />
      ) : (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{t("columns.customer")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.code")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.email")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.phone")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.group")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.locale")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.terms")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.discount")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.active")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.actions")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {customers.map((customer) => (
                <TableRow key={customer.id}>
                  <TableCell>
                    <Link href={buildLocalePath(locale, `/customers/${customer.id}`) as Route} className="font-medium text-[var(--primary)]">
                      {customer.display_name}
                    </Link>
                    <div className="text-sm text-[var(--muted-foreground)]">{customer.legal_name || customer.phone}</div>
                  </TableCell>
                  <TableCell>{customer.customer_code}</TableCell>
                  <TableCell>{customer.email}</TableCell>
                  <TableCell>{customer.phone}</TableCell>
                  <TableCell>{customerGroupMap.get(customer.customer_group_id)?.name ?? "-"}</TableCell>
                  <TableCell>{customer.preferred_locale.toUpperCase()}</TableCell>
                  <TableCell>{paymentTermMap.get(customer.default_payment_terms_id)?.name ?? "-"}</TableCell>
                  <TableCell className="numeric-cell">{customer.default_discount_percent}%</TableCell>
                  <TableCell>
                    <StatusBadge
                      status={customer.is_active ? "active" : "warning"}
                      label={customer.is_active ? t("states.active") : t("states.inactive")}
                    />
                  </TableCell>
                  <TableCell>
                    <CustomerRowActions tenantId={currentTenant.id} customerId={customer.id} isActive={customer.is_active} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrapper>
      )}
    </div>
  );
}
