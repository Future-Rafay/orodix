import type { Locale } from "@/lib/i18n";

export type BusinessReportKey =
  | "daily-sales"
  | "monthly-sales-summary"
  | "monthly-invoices"
  | "unpaid-overdue-invoices"
  | "payments-received"
  | "sales-by-customer"
  | "sales-by-item"
  | "tax-summary";

export const reportRouteAliases: Record<string, BusinessReportKey> = {
  "daily-sales": "daily-sales",
  "monthly-sales": "monthly-sales-summary",
  "monthly-sales-summary": "monthly-sales-summary",
  "monthly-invoices": "monthly-invoices",
  "unpaid-invoices": "unpaid-overdue-invoices",
  "unpaid-overdue-invoices": "unpaid-overdue-invoices",
  payments: "payments-received",
  "payments-received": "payments-received",
  "sales-by-customer": "sales-by-customer",
  "sales-by-item": "sales-by-item",
  "tax-summary": "tax-summary",
};

type ReportContent = {
  title: string;
  description: string;
};

export const businessReportKeys: BusinessReportKey[] = [
  "daily-sales",
  "monthly-sales-summary",
  "monthly-invoices",
  "unpaid-overdue-invoices",
  "payments-received",
  "sales-by-customer",
  "sales-by-item",
  "tax-summary",
];

export const reportContent: Record<Locale, Record<BusinessReportKey, ReportContent>> = {
  en: {
    "daily-sales": { title: "Daily sales", description: "Track practical daily invoice totals, tax, collected value, and open balances." },
    "monthly-sales-summary": { title: "Monthly sales summary", description: "Review revenue and collections by month across invoice activity." },
    "monthly-invoices": { title: "Monthly invoices", description: "Review invoice counts and status mix by month." },
    "unpaid-overdue-invoices": { title: "Unpaid / overdue invoices", description: "Find invoices with open balances and overdue exposure." },
    "payments-received": { title: "Payments received", description: "Review payment intake by date, invoice, customer, and method." },
    "sales-by-customer": { title: "Sales by customer", description: "See total billed, paid, and outstanding amounts per customer." },
    "sales-by-item": { title: "Sales by item", description: "Measure sold quantity and invoice value by catalog item." },
    "tax-summary": { title: "Tax summary", description: "Summarize taxable base, tax amount, and invoice count by tax profile." },
  },
  de: {
    "daily-sales": { title: "Daily sales", description: "Track practical daily invoice totals, tax, collected value, and open balances." },
    "monthly-sales-summary": { title: "Monthly sales summary", description: "Review revenue and collections by month across invoice activity." },
    "monthly-invoices": { title: "Monthly invoices", description: "Review invoice counts and status mix by month." },
    "unpaid-overdue-invoices": { title: "Unpaid / overdue invoices", description: "Find invoices with open balances and overdue exposure." },
    "payments-received": { title: "Payments received", description: "Review payment intake by date, invoice, customer, and method." },
    "sales-by-customer": { title: "Sales by customer", description: "See total billed, paid, and outstanding amounts per customer." },
    "sales-by-item": { title: "Sales by item", description: "Measure sold quantity and invoice value by catalog item." },
    "tax-summary": { title: "Tax summary", description: "Summarize taxable base, tax amount, and invoice count by tax profile." },
  },
  fr: {
    "daily-sales": { title: "Daily sales", description: "Track practical daily invoice totals, tax, collected value, and open balances." },
    "monthly-sales-summary": { title: "Monthly sales summary", description: "Review revenue and collections by month across invoice activity." },
    "monthly-invoices": { title: "Monthly invoices", description: "Review invoice counts and status mix by month." },
    "unpaid-overdue-invoices": { title: "Unpaid / overdue invoices", description: "Find invoices with open balances and overdue exposure." },
    "payments-received": { title: "Payments received", description: "Review payment intake by date, invoice, customer, and method." },
    "sales-by-customer": { title: "Sales by customer", description: "See total billed, paid, and outstanding amounts per customer." },
    "sales-by-item": { title: "Sales by item", description: "Measure sold quantity and invoice value by catalog item." },
    "tax-summary": { title: "Tax summary", description: "Summarize taxable base, tax amount, and invoice count by tax profile." },
  },
};
