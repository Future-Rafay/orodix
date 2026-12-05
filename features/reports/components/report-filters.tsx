import { useTranslations } from "next-intl";

import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { BusinessReportKey } from "@/features/reports/content";
import type { BusinessReportFilters } from "@/features/reports/server/service";
import type { BranchSummary } from "@/features/tenant/types";
import type { CustomerRecord } from "@/features/customers/types";
import type { CatalogCategoryRecord } from "@/features/catalog/types";
import type { CustomerGroupRecord } from "@/features/customers/types";
import type { Locale } from "@/lib/i18n";

type ReportFilterLookups = {
  branches: BranchSummary[];
  customers: CustomerRecord[];
  customerGroups: CustomerGroupRecord[];
  categories: CatalogCategoryRecord[];
};

type ReportFiltersProps = {
  reportKey: BusinessReportKey;
  filters: BusinessReportFilters;
  lookups: ReportFilterLookups;
};

export function DateRangeFilters({
  filters,
}: {
  filters: BusinessReportFilters;
}) {
  const t = useTranslations("Reports.business.filters");
  return (
    <>
      <Input name="dateFrom" type="date" aria-label={t("dateFrom")} defaultValue={filters.dateFrom ?? ""} />
      <Input name="dateTo" type="date" aria-label={t("dateTo")} defaultValue={filters.dateTo ?? ""} />
    </>
  );
}

export function DateSelector({ filters }: { filters: BusinessReportFilters }) {
  const t = useTranslations("Reports.business.filters");
  return <Input name="date" type="date" aria-label={t("date")} defaultValue={filters.date ?? ""} />;
}

export function MonthSelector({ filters }: { filters: BusinessReportFilters }) {
  const t = useTranslations("Reports.business.filters");
  return <Input name="month" type="month" aria-label={t("month")} defaultValue={filters.month ?? ""} />;
}

export function BranchSelector({
  branches,
  value,
}: {
  branches: BranchSummary[];
  value?: string;
}) {
  const t = useTranslations("Reports.business.filters");
  return (
    <Select name="branch" defaultValue={value ?? ""}>
      <option value="">{t("allBranches")}</option>
      {branches.map((entry) => (
        <option key={entry.id} value={entry.id}>
          {entry.name}
        </option>
      ))}
    </Select>
  );
}

export function CustomerSelector({
  customers,
  value,
}: {
  customers: CustomerRecord[];
  value?: string;
}) {
  const t = useTranslations("Reports.business.filters");
  return (
    <Select name="customer" defaultValue={value ?? ""}>
      <option value="">{t("allCustomers")}</option>
      {customers.map((entry) => (
        <option key={entry.id} value={entry.id}>
          {entry.display_name}
        </option>
      ))}
    </Select>
  );
}

export function CustomerGroupSelector({
  groups,
  value,
}: {
  groups: CustomerGroupRecord[];
  value?: string;
}) {
  const t = useTranslations("Reports.business.filters");
  return (
    <Select name="customerGroup" defaultValue={value ?? ""}>
      <option value="">{t("allCustomerGroups")}</option>
      {groups.map((entry) => (
        <option key={entry.id} value={entry.id}>
          {entry.name}
        </option>
      ))}
    </Select>
  );
}

function getCategoryLabel(category: CatalogCategoryRecord, locale: Locale) {
  return (
    category.name_translations[locale] ||
    category.name_translations.en ||
    category.code
  );
}

export function CategorySelector({
  categories,
  value,
  locale = "en",
}: {
  categories: CatalogCategoryRecord[];
  value?: string;
  locale?: Locale;
}) {
  const t = useTranslations("Reports.business.filters");
  return (
    <Select name="category" defaultValue={value ?? ""}>
      <option value="">{t("allCategories")}</option>
      {categories.map((entry) => (
        <option key={entry.id} value={entry.id}>
          {getCategoryLabel(entry, locale)}
        </option>
      ))}
    </Select>
  );
}

export function StatusSelector({ value }: { value?: string }) {
  const t = useTranslations("Reports.business.filters");
  const b = useTranslations("Reports.business");
  return (
    <Select name="status" defaultValue={value ?? ""}>
      <option value="">{t("allStatuses")}</option>
      <option value="issued">{b("statuses.issued")}</option>
      <option value="sent">{b("statuses.sent")}</option>
      <option value="partially_paid">{b("statuses.partially_paid")}</option>
      <option value="paid">{b("statuses.paid")}</option>
      <option value="overdue">{b("statuses.overdue")}</option>
    </Select>
  );
}

export function ChannelSelector({ value }: { value?: string }) {
  const t = useTranslations("Reports.business.filters");
  const b = useTranslations("Reports.business");
  return (
    <Select name="channel" defaultValue={value ?? ""}>
      <option value="">{t("allChannels")}</option>
      <option value="invoice">{b("channels.invoice")}</option>
      <option value="ecommerce">{b("channels.ecommerce")}</option>
      <option value="pos">{b("channels.pos")}</option>
    </Select>
  );
}

export function ReportFilters({
  reportKey,
  filters,
  lookups,
}: ReportFiltersProps) {
  const t = useTranslations("Reports.business.filters");
  const b = useTranslations("Reports.business");
  const usesMonth =
    reportKey === "monthly-sales-summary" || reportKey === "monthly-invoices";
  const usesChannel =
    reportKey === "daily-sales" ||
    reportKey === "monthly-sales-summary" ||
    reportKey === "tax-summary";
  const usesCustomer =
    reportKey === "monthly-invoices" ||
    reportKey === "unpaid-overdue-invoices" ||
    reportKey === "payments-received" ||
    reportKey === "sales-by-customer";
  const usesCustomerGroup = reportKey === "sales-by-customer";
  const usesCategory =
    reportKey === "sales-by-item" || reportKey === "tax-summary";

  return (
    <>
      <BranchSelector branches={lookups.branches} value={filters.branchId} />
      {reportKey === "daily-sales" ? (
        <DateSelector filters={filters} />
      ) : usesMonth ? (
        <MonthSelector filters={filters} />
      ) : (
        <DateRangeFilters filters={filters} />
      )}
      {usesChannel ? <ChannelSelector value={filters.channel} /> : null}
      {usesCustomer ? (
        <CustomerSelector
          customers={lookups.customers}
          value={filters.customerId}
        />
      ) : null}
      {usesCustomerGroup ? (
        <CustomerGroupSelector
          groups={lookups.customerGroups}
          value={filters.customerGroupId}
        />
      ) : null}
      {usesCategory ? (
        <CategorySelector
          categories={lookups.categories}
          value={filters.categoryId}
        />
      ) : null}
      {reportKey === "monthly-invoices" ? (
        <StatusSelector value={filters.status} />
      ) : null}
      {reportKey === "payments-received" ? (
        <Select name="paymentMethod" defaultValue={filters.paymentMethod ?? ""}>
          <option value="">{t("allMethods")}</option>
          <option value="bank_transfer">{b("methods.bank_transfer")}</option>
          <option value="cash">{b("methods.cash")}</option>
          <option value="card">{b("methods.card")}</option>
        </Select>
      ) : null}
      {reportKey === "unpaid-overdue-invoices" ? (
        <Select
          name="overdueOnly"
          defaultValue={filters.overdueOnly ? "true" : ""}
        >
          <option value="">{t("unpaidAndOverdue")}</option>
          <option value="true">{t("overdueOnly")}</option>
        </Select>
      ) : null}
    </>
  );
}
