import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Locale } from "@/lib/i18n";
import type { BusinessReportKey } from "@/features/reports/content";
import { todayIn } from "@/lib/dates";
import { chunk, fetchAllRows } from "@/lib/postgrest";

export type BusinessReportFilters = {
  branchId?: string;
  date?: string;
  dateFrom?: string;
  dateTo?: string;
  q?: string;
  channel?: string;
  customerId?: string;
  customerGroupId?: string;
  categoryId?: string;
  status?: string;
  paymentMethod?: string;
  month?: string;
  year?: string;
  overdueOnly?: boolean;
};

export type BusinessReportSearchParams = {
  branch?: string | null;
  date?: string | null;
  dateFrom?: string | null;
  dateTo?: string | null;
  q?: string | null;
  channel?: string | null;
  customer?: string | null;
  customerGroup?: string | null;
  category?: string | null;
  status?: string | null;
  paymentMethod?: string | null;
  month?: string | null;
  year?: string | null;
  overdueOnly?: string | null;
};

export type ReportCard = {
  label: string;
  value: string | number;
};

export type BusinessReportResult = {
  key: BusinessReportKey;
  cards: ReportCard[];
  columns: Array<{ key: string; label: string; numeric?: boolean }>;
  rows: Array<Record<string, string | number | null>>;
};

type InvoiceDataset = {
  id: string;
  branch_id: string;
  customer_id: string;
  issue_date: string;
  due_date: string;
  status: string;
  sales_channel: string | null;
  document_number: string | null;
  subtotal_amount: number;
  discount_amount: number;
  total_amount: number;
  paid_amount: number;
  balance_amount: number;
  tax_amount: number;
  customer?:
    | { display_name: string; email: string; customer_group_id?: string | null }
    | undefined;
  branch?: { name: string } | undefined;
};

type PaymentDataset = {
  id: string;
  invoice_id: string;
  payment_date: string;
  payment_method: string;
  amount: number;
  reference: string | null;
  invoice?:
    | {
        document_number: string | null;
        sales_channel?: string | null;
        customer?: { display_name: string }[] | null;
        branch?: { name: string }[] | null;
      }
    | undefined;
};

type LineDataset = {
  invoice_id: string;
  item_id: string | null;
  tax_profile_id: string | null;
  description: string;
  quantity: number;
  line_total: number;
  line_tax_amount: number;
  tax_rate: number;
  item?:
    | {
        sku: string;
        name_translations: Record<string, string> | null;
        category_id: string | null;
        subcategory_id: string | null;
      }
    | undefined;
  taxProfile?:
    | {
        code: string | null;
        name: string;
      }
    | undefined;
};

function monthKey(date: string) {
  return date.slice(0, 7);
}

function todayKey() {
  return todayIn();
}

function dateKeyToUtcTime(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

export function calculateDaysOverdue(dueDate: string, asOfDate = todayKey()) {
  return Math.max(
    Math.floor(
      (dateKeyToUtcTime(asOfDate) - dateKeyToUtcTime(dueDate)) / 86400000,
    ),
    0,
  );
}

export function buildReportDateRange(
  filters: Pick<
    BusinessReportFilters,
    "date" | "month" | "year" | "dateFrom" | "dateTo"
  >,
) {
  const { month, year } = filters;
  if (filters.date) {
    return {
      dateFrom: filters.date,
      dateTo: filters.date,
    };
  }

  if (month) {
    const [inputYear, inputMonth] = month.split("-");
    if (inputYear && inputMonth) {
      const lastDay = new Date(
        Number(inputYear),
        Number(inputMonth),
        0,
      ).getDate();
      return {
        dateFrom: `${inputYear}-${inputMonth}-01`,
        dateTo: `${inputYear}-${inputMonth}-${String(lastDay).padStart(2, "0")}`,
      };
    }
  }

  if (year) {
    return {
      dateFrom: `${year}-01-01`,
      dateTo: `${year}-12-31`,
    };
  }

  return {
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
  };
}

export function parseBusinessReportFilters(
  params: BusinessReportSearchParams,
): BusinessReportFilters {
  return {
    branchId: params.branch || undefined,
    date: params.date || undefined,
    dateFrom: params.dateFrom || undefined,
    dateTo: params.dateTo || undefined,
    q: params.q || undefined,
    channel: params.channel || undefined,
    customerId: params.customer || undefined,
    customerGroupId: params.customerGroup || undefined,
    categoryId: params.category || undefined,
    status: params.status || undefined,
    paymentMethod: params.paymentMethod || undefined,
    month: params.month || undefined,
    year: params.year || undefined,
    overdueOnly: params.overdueOnly === "true",
  };
}

export function buildBusinessReportExportParams(
  filters: BusinessReportFilters,
) {
  const params = new URLSearchParams();
  if (filters.branchId) params.set("branch", filters.branchId);
  if (filters.date) params.set("date", filters.date);
  if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
  if (filters.dateTo) params.set("dateTo", filters.dateTo);
  if (filters.q) params.set("q", filters.q);
  if (filters.channel) params.set("channel", filters.channel);
  if (filters.customerId) params.set("customer", filters.customerId);
  if (filters.customerGroupId)
    params.set("customerGroup", filters.customerGroupId);
  if (filters.categoryId) params.set("category", filters.categoryId);
  if (filters.status) params.set("status", filters.status);
  if (filters.paymentMethod) params.set("paymentMethod", filters.paymentMethod);
  if (filters.month) params.set("month", filters.month);
  if (filters.year) params.set("year", filters.year);
  if (filters.overdueOnly) params.set("overdueOnly", "true");
  return params.toString();
}

function getItemLabel(
  item:
    | { sku: string; name_translations: Record<string, string> | null }
    | undefined,
  locale: Locale,
) {
  return (
    item?.name_translations?.[locale] ||
    item?.name_translations?.en ||
    item?.sku ||
    "Custom line"
  );
}

export function filterReportInvoices(
  invoices: InvoiceDataset[],
  filters: BusinessReportFilters,
) {
  const { dateFrom, dateTo } = buildReportDateRange(filters);

  return invoices.filter((invoice) => {
    if (filters.branchId && invoice.branch_id !== filters.branchId)
      return false;
    if (filters.customerId && invoice.customer_id !== filters.customerId)
      return false;
    if (
      filters.customerGroupId &&
      invoice.customer?.customer_group_id !== filters.customerGroupId
    )
      return false;
    if (
      filters.channel &&
      (invoice.sales_channel ?? "invoice") !== filters.channel
    )
      return false;
    if (filters.status && invoice.status !== filters.status) return false;
    if (dateFrom && invoice.issue_date < dateFrom) return false;
    if (dateTo && invoice.issue_date > dateTo) return false;
    if (
      filters.overdueOnly &&
      !(
        Number(invoice.balance_amount) > 0 &&
        calculateDaysOverdue(invoice.due_date) > 0
      )
    )
      return false;
    if (filters.q?.trim()) {
      const term = filters.q.trim().toLowerCase();
      const haystack = [
        invoice.document_number ?? "",
        invoice.customer?.display_name ?? "",
        invoice.branch?.name ?? "",
        invoice.status,
        invoice.sales_channel ?? "invoice",
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return invoice.status !== "draft";
  });
}

function filterReportPayments(
  payments: PaymentDataset[],
  filters: BusinessReportFilters,
) {
  const { dateFrom, dateTo } = buildReportDateRange(filters);

  return payments.filter((payment) => {
    if (
      filters.paymentMethod &&
      payment.payment_method !== filters.paymentMethod
    )
      return false;
    if (dateFrom && payment.payment_date < dateFrom) return false;
    if (dateTo && payment.payment_date > dateTo) return false;
    if (
      filters.channel &&
      (payment.invoice?.sales_channel ?? "invoice") !== filters.channel
    )
      return false;
    if (filters.q?.trim()) {
      const term = filters.q.trim().toLowerCase();
      const haystack = [
        payment.invoice?.document_number ?? "",
        payment.invoice?.customer?.[0]?.display_name ?? "",
        payment.reference ?? "",
        payment.payment_method,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return true;
  });
}

function buildPaymentMethodTotals(payments: PaymentDataset[]) {
  const totals = new Map<string, number>();
  for (const payment of payments) {
    totals.set(
      payment.payment_method,
      (totals.get(payment.payment_method) ?? 0) + Number(payment.amount),
    );
  }
  return totals;
}

function buildPaymentScopedInvoiceFilters(
  filters: BusinessReportFilters,
): BusinessReportFilters {
  return {
    branchId: filters.branchId,
    channel: filters.channel,
    customerId: filters.customerId,
    customerGroupId: filters.customerGroupId,
  };
}

function filterReportLines(
  lines: LineDataset[],
  filters: BusinessReportFilters,
) {
  return lines.filter((line) => {
    if (
      filters.categoryId &&
      line.item?.category_id !== filters.categoryId &&
      line.item?.subcategory_id !== filters.categoryId
    ) {
      return false;
    }

    return true;
  });
}

function getTaxProfileLabel(line: LineDataset) {
  if (line.taxProfile?.code) {
    return `${line.taxProfile.code} - ${line.taxProfile.name}`;
  }

  return line.taxProfile?.name ?? `${line.tax_rate}%`;
}

export function calculateBusinessReport(params: {
  key: BusinessReportKey;
  locale: Locale;
  invoices: InvoiceDataset[];
  payments: PaymentDataset[];
  lines: LineDataset[];
  asOfDate?: string;
  filters?: Pick<BusinessReportFilters, "categoryId">;
}): BusinessReportResult {
  const { key, locale, invoices, payments, lines, asOfDate, filters } = params;
  const reportLines = filterReportLines(lines, filters ?? {});

  if (key === "daily-sales") {
    const map = new Map<
      string,
      {
        invoices: number;
        subtotal: number;
        discount: number;
        tax: number;
        total: number;
        paid: number;
      }
    >();
    for (const invoice of invoices) {
      const current = map.get(invoice.issue_date) ?? {
        invoices: 0,
        subtotal: 0,
        discount: 0,
        tax: 0,
        total: 0,
        paid: 0,
      };
      current.invoices += 1;
      current.subtotal += Number(invoice.subtotal_amount);
      current.discount += Number(invoice.discount_amount);
      current.tax += Number(invoice.tax_amount);
      current.total += Number(invoice.total_amount);
      map.set(invoice.issue_date, current);
    }
    for (const payment of payments) {
      const current = map.get(payment.payment_date) ?? {
        invoices: 0,
        subtotal: 0,
        discount: 0,
        tax: 0,
        total: 0,
        paid: 0,
      };
      current.paid += Number(payment.amount);
      map.set(payment.payment_date, current);
    }
    const rows = [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, value]) => ({
        date,
        document_count: value.invoices,
        subtotal_amount: Number(value.subtotal.toFixed(2)),
        discount_amount: Number(value.discount.toFixed(2)),
        tax_amount: Number(value.tax.toFixed(2)),
        total_amount: Number(value.total.toFixed(2)),
        paid_amount: Number(value.paid.toFixed(2)),
      }));
    return {
      key,
      cards: [
        {
          label: "Sales documents",
          value: rows.reduce((sum, row) => sum + Number(row.document_count), 0),
        },
        {
          label: "Subtotal",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.subtotal_amount), 0)
              .toFixed(2),
          ),
        },
        {
          label: "Discount",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.discount_amount), 0)
              .toFixed(2),
          ),
        },
        {
          label: "Tax",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.tax_amount), 0)
              .toFixed(2),
          ),
        },
        {
          label: "Total sales",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.total_amount), 0)
              .toFixed(2),
          ),
        },
        {
          label: "Payments received",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.paid_amount), 0)
              .toFixed(2),
          ),
        },
      ],
      columns: [
        { key: "date", label: "Date" },
        { key: "document_count", label: "Documents", numeric: true },
        { key: "subtotal_amount", label: "Subtotal", numeric: true },
        { key: "discount_amount", label: "Discount", numeric: true },
        { key: "tax_amount", label: "Tax", numeric: true },
        { key: "total_amount", label: "Sales", numeric: true },
        { key: "paid_amount", label: "Payments", numeric: true },
      ],
      rows,
    };
  }

  if (key === "monthly-sales-summary") {
    const map = new Map<
      string,
      {
        invoices: number;
        gross: number;
        tax: number;
        discount: number;
        paid: number;
        unpaid: number;
      }
    >();
    for (const invoice of invoices) {
      const month = monthKey(invoice.issue_date);
      const current = map.get(month) ?? {
        invoices: 0,
        gross: 0,
        tax: 0,
        discount: 0,
        paid: 0,
        unpaid: 0,
      };
      current.invoices += 1;
      current.gross += Number(invoice.total_amount);
      current.tax += Number(invoice.tax_amount);
      current.discount += Number(invoice.discount_amount);
      current.unpaid += Number(invoice.balance_amount);
      map.set(month, current);
    }
    for (const payment of payments) {
      const month = monthKey(payment.payment_date);
      const current = map.get(month) ?? {
        invoices: 0,
        gross: 0,
        tax: 0,
        discount: 0,
        paid: 0,
        unpaid: 0,
      };
      current.paid += Number(payment.amount);
      map.set(month, current);
    }
    const rows = [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, value]) => ({
        month,
        invoice_count: value.invoices,
        gross_amount: Number(value.gross.toFixed(2)),
        tax_amount: Number(value.tax.toFixed(2)),
        discount_amount: Number(value.discount.toFixed(2)),
        paid_amount: Number(value.paid.toFixed(2)),
        unpaid_amount: Number(value.unpaid.toFixed(2)),
      }));
    return {
      key,
      cards: [
        {
          label: "Invoice count",
          value: rows.reduce((sum, row) => sum + Number(row.invoice_count), 0),
        },
        {
          label: "Total sales",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.gross_amount), 0)
              .toFixed(2),
          ),
        },
        {
          label: "Paid total",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.paid_amount), 0)
              .toFixed(2),
          ),
        },
        {
          label: "Unpaid total",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.unpaid_amount), 0)
              .toFixed(2),
          ),
        },
        {
          label: "Tax total",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.tax_amount), 0)
              .toFixed(2),
          ),
        },
        {
          label: "Discount total",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.discount_amount), 0)
              .toFixed(2),
          ),
        },
      ],
      columns: [
        { key: "month", label: "Month" },
        { key: "invoice_count", label: "Invoices", numeric: true },
        { key: "gross_amount", label: "Gross sales", numeric: true },
        { key: "tax_amount", label: "Tax", numeric: true },
        { key: "discount_amount", label: "Discount", numeric: true },
        { key: "paid_amount", label: "Paid", numeric: true },
        { key: "unpaid_amount", label: "Unpaid", numeric: true },
      ],
      rows,
    };
  }

  if (key === "monthly-invoices") {
    const rows = invoices
      .slice()
      .sort((left, right) => right.issue_date.localeCompare(left.issue_date))
      .map((invoice) => ({
        issue_date: invoice.issue_date,
        document_number: invoice.document_number ?? "Draft",
        customer_name: invoice.customer?.display_name ?? "-",
        due_date: invoice.due_date,
        status: invoice.status,
        total_amount: Number(invoice.total_amount),
        paid_amount: Number(invoice.paid_amount),
        balance_amount: Number(invoice.balance_amount),
        sent_indicator: invoice.status === "sent" ? "yes" : "no",
      }));
    return {
      key,
      cards: [
        { label: "Invoices", value: rows.length },
        {
          label: "Invoiced",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.total_amount), 0)
              .toFixed(2),
          ),
        },
        {
          label: "Paid",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.paid_amount), 0)
              .toFixed(2),
          ),
        },
        {
          label: "Outstanding",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.balance_amount), 0)
              .toFixed(2),
          ),
        },
      ],
      columns: [
        { key: "issue_date", label: "Invoice date" },
        { key: "document_number", label: "Invoice" },
        { key: "customer_name", label: "Customer" },
        { key: "due_date", label: "Due date" },
        { key: "status", label: "Status" },
        { key: "total_amount", label: "Total", numeric: true },
        { key: "paid_amount", label: "Paid", numeric: true },
        { key: "balance_amount", label: "Balance", numeric: true },
      ],
      rows,
    };
  }

  if (key === "unpaid-overdue-invoices") {
    const rows = invoices
      .filter((invoice) => Number(invoice.balance_amount) > 0)
      .map((invoice) => ({
        document_number: invoice.document_number ?? "Draft",
        issue_date: invoice.issue_date,
        customer_name: invoice.customer?.display_name ?? "-",
        due_date: invoice.due_date,
        days_overdue: calculateDaysOverdue(invoice.due_date, asOfDate),
        status: invoice.status,
        total_amount: Number(invoice.total_amount),
        balance_amount: Number(invoice.balance_amount),
      }))
      .sort((left, right) => right.days_overdue - left.days_overdue);
    return {
      key,
      cards: [
        { label: "Unpaid invoices", value: rows.length },
        {
          label: "Overdue invoices",
          value: rows.filter((row) => row.days_overdue > 0).length,
        },
        {
          label: "Outstanding",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.balance_amount), 0)
              .toFixed(2),
          ),
        },
        {
          label: "Overdue outstanding",
          value: Number(
            rows
              .filter((row) => row.days_overdue > 0)
              .reduce((sum, row) => sum + Number(row.balance_amount), 0)
              .toFixed(2),
          ),
        },
      ],
      columns: [
        { key: "document_number", label: "Invoice number" },
        { key: "issue_date", label: "Invoice date" },
        { key: "customer_name", label: "Customer" },
        { key: "due_date", label: "Due date" },
        { key: "days_overdue", label: "Days overdue", numeric: true },
        { key: "status", label: "Status" },
        { key: "total_amount", label: "Total", numeric: true },
        { key: "balance_amount", label: "Balance", numeric: true },
      ],
      rows,
    };
  }

  if (key === "payments-received") {
    const methodTotals = buildPaymentMethodTotals(payments);
    const rows = payments
      .slice()
      .sort((left, right) =>
        right.payment_date.localeCompare(left.payment_date),
      )
      .map((payment) => ({
        payment_date: payment.payment_date,
        document_number: payment.invoice?.document_number ?? "-",
        customer_name: payment.invoice?.customer?.[0]?.display_name ?? "-",
        payment_method: payment.payment_method,
        amount: Number(payment.amount),
        branch_name: payment.invoice?.branch?.[0]?.name ?? "-",
      }));
    const topMethod = [...methodTotals.entries()].sort(
      (left, right) => right[1] - left[1],
    )[0];
    return {
      key,
      cards: [
        { label: "Payments", value: rows.length },
        {
          label: "Received",
          value: Number(
            rows.reduce((sum, row) => sum + Number(row.amount), 0).toFixed(2),
          ),
        },
        { label: "Methods", value: methodTotals.size },
        {
          label: topMethod ? `${topMethod[0]} total` : "Top method",
          value: Number((topMethod?.[1] ?? 0).toFixed(2)),
        },
      ],
      columns: [
        { key: "payment_date", label: "Payment date" },
        { key: "document_number", label: "Invoice number" },
        { key: "customer_name", label: "Customer" },
        { key: "payment_method", label: "Payment method" },
        { key: "amount", label: "Amount", numeric: true },
        { key: "branch_name", label: "Branch" },
      ],
      rows,
    };
  }

  if (key === "sales-by-customer") {
    const map = new Map<
      string,
      {
        customer: string;
        invoices: number;
        total: number;
        paid: number;
        balance: number;
      }
    >();
    for (const invoice of invoices) {
      const customerKey =
        invoice.customer_id || invoice.customer?.display_name || "unknown";
      const customerLabel = invoice.customer?.display_name ?? "Unknown";
      const current = map.get(customerKey) ?? {
        customer: customerLabel,
        invoices: 0,
        total: 0,
        paid: 0,
        balance: 0,
      };
      current.invoices += 1;
      current.total += Number(invoice.total_amount);
      current.paid += Number(invoice.paid_amount);
      current.balance += Number(invoice.balance_amount);
      map.set(customerKey, current);
    }
    const rows = [...map.values()]
      .sort((left, right) => right.total - left.total)
      .map((value) => ({
        customer_name: value.customer,
        invoice_count: value.invoices,
        total_amount: Number(value.total.toFixed(2)),
        paid_amount: Number(value.paid.toFixed(2)),
        balance_amount: Number(value.balance.toFixed(2)),
      }));
    return {
      key,
      cards: [
        { label: "Customers", value: rows.length },
        {
          label: "Invoiced",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.total_amount), 0)
              .toFixed(2),
          ),
        },
        {
          label: "Paid",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.paid_amount), 0)
              .toFixed(2),
          ),
        },
        {
          label: "Outstanding",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.balance_amount), 0)
              .toFixed(2),
          ),
        },
      ],
      columns: [
        { key: "customer_name", label: "Customer" },
        { key: "invoice_count", label: "Invoices", numeric: true },
        { key: "total_amount", label: "Total invoiced", numeric: true },
        { key: "paid_amount", label: "Total paid", numeric: true },
        { key: "balance_amount", label: "Outstanding", numeric: true },
      ],
      rows,
    };
  }

  if (key === "sales-by-item") {
    const map = new Map<
      string,
      { item: string; sku: string; quantity: number; sales: number }
    >();
    for (const line of reportLines) {
      const itemName = getItemLabel(line.item, locale);
      const sku = line.item?.sku ?? "-";
      const mapKey = line.item_id ?? `${sku}:${itemName}`;
      const current = map.get(mapKey) ?? {
        item: itemName,
        sku,
        quantity: 0,
        sales: 0,
      };
      current.quantity += Number(line.quantity);
      current.sales += Number(line.line_total);
      map.set(mapKey, current);
    }
    const rows = [...map.values()]
      .sort((left, right) => right.sales - left.sales)
      .map((value) => ({
        item_name: value.item,
        sku: value.sku,
        quantity: Number(value.quantity.toFixed(3)),
        sales_amount: Number(value.sales.toFixed(2)),
        average_price: Number(
          (value.sales / Math.max(value.quantity, 1)).toFixed(2),
        ),
      }));
    return {
      key,
      cards: [
        { label: "Items", value: rows.length },
        {
          label: "Quantity",
          value: Number(
            rows.reduce((sum, row) => sum + Number(row.quantity), 0).toFixed(3),
          ),
        },
        {
          label: "Sales",
          value: Number(
            rows
              .reduce((sum, row) => sum + Number(row.sales_amount), 0)
              .toFixed(2),
          ),
        },
        {
          label: "Average price",
          value: Number(
            (
              rows.reduce((sum, row) => sum + Number(row.average_price), 0) /
              Math.max(rows.length, 1)
            ).toFixed(2),
          ),
        },
      ],
      columns: [
        { key: "item_name", label: "Item" },
        { key: "sku", label: "SKU" },
        { key: "quantity", label: "Quantity", numeric: true },
        { key: "sales_amount", label: "Sales", numeric: true },
        { key: "average_price", label: "Average selling price", numeric: true },
      ],
      rows,
    };
  }

  const taxMap = new Map<
    string,
    {
      profile: string;
      rate: number;
      taxable: number;
      tax: number;
      gross: number;
    }
  >();
  for (const line of reportLines) {
    const profile = getTaxProfileLabel(line);
    const taxable = Number(line.line_total) - Number(line.line_tax_amount);
    const current = taxMap.get(profile) ?? {
      profile,
      rate: Number(line.tax_rate),
      taxable: 0,
      tax: 0,
      gross: 0,
    };
    current.taxable += taxable;
    current.tax += Number(line.line_tax_amount);
    current.gross += Number(line.line_total);
    taxMap.set(profile, current);
  }
  const rows = [...taxMap.values()]
    .sort((left, right) => left.rate - right.rate)
    .map((value) => ({
      tax_profile: value.profile,
      taxable_amount: Number(value.taxable.toFixed(2)),
      tax_amount: Number(value.tax.toFixed(2)),
      gross_amount: Number(value.gross.toFixed(2)),
    }));
  return {
    key,
    cards: [
      { label: "Tax profiles", value: rows.length },
      {
        label: "Taxable amount",
        value: Number(
          rows
            .reduce((sum, row) => sum + Number(row.taxable_amount), 0)
            .toFixed(2),
        ),
      },
      {
        label: "Tax amount",
        value: Number(
          rows.reduce((sum, row) => sum + Number(row.tax_amount), 0).toFixed(2),
        ),
      },
      {
        label: "Gross amount",
        value: Number(
          rows
            .reduce((sum, row) => sum + Number(row.gross_amount), 0)
            .toFixed(2),
        ),
      },
    ],
    columns: [
      { key: "tax_profile", label: "Tax profile" },
      { key: "taxable_amount", label: "Taxable amount", numeric: true },
      { key: "tax_amount", label: "Tax amount", numeric: true },
      { key: "gross_amount", label: "Gross amount", numeric: true },
    ],
    rows,
  };
}

export async function getBusinessReport(params: {
  tenantId: string;
  locale: Locale;
  key: BusinessReportKey;
  filters: BusinessReportFilters;
}) {
  const supabase = await createSupabaseServerClient();
  const { dateFrom, dateTo } = buildReportDateRange(params.filters);
  const currentDate = todayKey();
  const reportNeedsPayments =
    params.key === "daily-sales" ||
    params.key === "monthly-sales-summary" ||
    params.key === "payments-received";
  const buildInvoiceQuery = () => {
    let invoiceQuery = supabase
      .from("invoices")
      .select(
        "id, branch_id, customer_id, issue_date, due_date, status, sales_channel, document_number, subtotal_amount, discount_amount, total_amount, paid_amount, balance_amount, tax_amount, customer:customers(display_name, email, customer_group_id), branch:branches(name)",
      )
      .eq("tenant_id", params.tenantId)
      .order("issue_date", { ascending: false })
      .order("id");

    if (params.filters.branchId)
      invoiceQuery = invoiceQuery.eq("branch_id", params.filters.branchId);
    if (params.filters.customerId)
      invoiceQuery = invoiceQuery.eq("customer_id", params.filters.customerId);
    if (params.filters.channel)
      invoiceQuery = invoiceQuery.eq("sales_channel", params.filters.channel);
    if (params.filters.status)
      invoiceQuery = invoiceQuery.eq("status", params.filters.status);
    if (dateFrom) invoiceQuery = invoiceQuery.gte("issue_date", dateFrom);
    if (dateTo) invoiceQuery = invoiceQuery.lte("issue_date", dateTo);
    if (params.filters.overdueOnly)
      invoiceQuery = invoiceQuery
        .gt("balance_amount", 0)
        .lt("due_date", currentDate);
    return invoiceQuery;
  };

  const rawInvoices = await fetchAllRows((from, to) =>
    buildInvoiceQuery().range(from, to),
  );

  const invoiceDataset = (rawInvoices ?? []).map((invoice) => ({
    ...invoice,
    customer: Array.isArray(invoice.customer)
      ? invoice.customer[0]
      : invoice.customer,
    branch: Array.isArray(invoice.branch) ? invoice.branch[0] : invoice.branch,
  })) as InvoiceDataset[];

  const invoices = filterReportInvoices(invoiceDataset, params.filters);

  const invoiceIds = invoices.map((invoice) => invoice.id);
  let paymentScopedInvoiceIds: string[] = [];

  let payments: PaymentDataset[] = [];
  let lines: LineDataset[] = [];

  if (reportNeedsPayments) {
    const paymentInvoiceFilters = buildPaymentScopedInvoiceFilters(
      params.filters,
    );
    const buildPaymentInvoiceQuery = () => {
      let paymentInvoiceQuery = supabase
        .from("invoices")
        .select("id, customer:customers(customer_group_id)")
        .eq("tenant_id", params.tenantId)
        .order("id");

      if (paymentInvoiceFilters.branchId)
        paymentInvoiceQuery = paymentInvoiceQuery.eq(
          "branch_id",
          paymentInvoiceFilters.branchId,
        );
      if (paymentInvoiceFilters.customerId)
        paymentInvoiceQuery = paymentInvoiceQuery.eq(
          "customer_id",
          paymentInvoiceFilters.customerId,
        );
      if (paymentInvoiceFilters.channel)
        paymentInvoiceQuery = paymentInvoiceQuery.eq(
          "sales_channel",
          paymentInvoiceFilters.channel,
        );

      return paymentInvoiceQuery;
    };
    const paymentScopedInvoices = await fetchAllRows((from, to) =>
      buildPaymentInvoiceQuery().range(from, to),
    );
    paymentScopedInvoiceIds = paymentScopedInvoices
      .filter((invoice) => {
        const customer = Array.isArray(invoice.customer)
          ? invoice.customer[0]
          : invoice.customer;
        return (
          !paymentInvoiceFilters.customerGroupId ||
          customer?.customer_group_id === paymentInvoiceFilters.customerGroupId
        );
      })
      .map((invoice) => invoice.id);
  }

  const buildPaymentQuery = (ids: string[]) => {
    let query = supabase
      .from("invoice_payments")
      .select(
        "id, invoice_id, payment_date, payment_method, amount, reference, invoice:invoices(document_number, sales_channel, customer:customers(display_name), branch:branches(name))",
      )
      .eq("tenant_id", params.tenantId)
      .in("invoice_id", ids)
      .order("payment_date", { ascending: false })
      .order("id");
    if (params.filters.paymentMethod)
      query = query.eq("payment_method", params.filters.paymentMethod);
    if (dateFrom) query = query.gte("payment_date", dateFrom);
    if (dateTo) query = query.lte("payment_date", dateTo);
    return query;
  };
  const buildLineQuery = (ids: string[]) =>
    supabase
      .from("invoice_lines")
      .select(
        "invoice_id, item_id, tax_profile_id, description, quantity, line_total, line_tax_amount, tax_rate, item:catalog_items(sku, name_translations, category_id, subcategory_id), taxProfile:tax_profiles(code, name)",
      )
      .eq("tenant_id", params.tenantId)
      .in("invoice_id", ids)
      .order("id");
  const readByIds = async <T>(
    ids: string[],
    build: (ids: string[]) => {
      range: (
        from: number,
        to: number,
      ) => PromiseLike<{ data: T[] | null; error: unknown }>;
    },
  ) =>
    (
      await Promise.all(
        chunk(ids).map((batch) =>
          fetchAllRows((from, to) => build(batch).range(from, to)),
        ),
      )
    ).flat();

  if (
    invoiceIds.length > 0 ||
    (reportNeedsPayments && paymentScopedInvoiceIds.length > 0)
  ) {
    const [rawPayments, rawLines] = await Promise.all([
      reportNeedsPayments
        ? readByIds(paymentScopedInvoiceIds, buildPaymentQuery)
        : Promise.resolve([]),
      readByIds(invoiceIds, buildLineQuery),
    ]);

    payments = filterReportPayments(
      (rawPayments ?? []).map((payment) => ({
        ...payment,
        invoice: Array.isArray(payment.invoice)
          ? payment.invoice[0]
          : payment.invoice,
      })) as PaymentDataset[],
      params.filters,
    );
    lines = (rawLines ?? []).map((line) => ({
      ...line,
      item: Array.isArray(line.item) ? line.item[0] : line.item,
      taxProfile: Array.isArray(line.taxProfile)
        ? line.taxProfile[0]
        : line.taxProfile,
    })) as LineDataset[];
  }

  return calculateBusinessReport({
    key: params.key,
    locale: params.locale,
    invoices,
    payments,
    lines,
    filters: params.filters,
  });
}
