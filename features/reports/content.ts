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
    "daily-sales": { title: "Tagesumsatz", description: "Tägliche Rechnungssummen, Steuern, eingegangene Zahlungen und offene Beträge verfolgen." },
    "monthly-sales-summary": { title: "Monatliche Umsatzübersicht", description: "Umsatz und Zahlungseingänge pro Monat über alle Rechnungen prüfen." },
    "monthly-invoices": { title: "Monatliche Rechnungen", description: "Anzahl der Rechnungen und Statusverteilung pro Monat prüfen." },
    "unpaid-overdue-invoices": { title: "Offene / überfällige Rechnungen", description: "Rechnungen mit offenem Saldo und überfälligen Beträgen finden." },
    "payments-received": { title: "Zahlungseingänge", description: "Zahlungseingänge nach Datum, Rechnung, Kunde und Zahlungsart prüfen." },
    "sales-by-customer": { title: "Umsatz nach Kunde", description: "Fakturierte, bezahlte und offene Beträge pro Kunde anzeigen." },
    "sales-by-item": { title: "Umsatz nach Artikel", description: "Verkaufte Menge und Rechnungswert pro Katalogartikel messen." },
    "tax-summary": { title: "Steuerübersicht", description: "Steuerbare Basis, Steuerbetrag und Anzahl Rechnungen pro Steuerprofil zusammenfassen." },
  },
  fr: {
    "daily-sales": { title: "Ventes du jour", description: "Suivre les totaux quotidiens des factures, la TVA, les encaissements et les soldes ouverts." },
    "monthly-sales-summary": { title: "Synthèse mensuelle des ventes", description: "Analyser le chiffre d'affaires et les encaissements par mois." },
    "monthly-invoices": { title: "Factures mensuelles", description: "Analyser le nombre de factures et la répartition des statuts par mois." },
    "unpaid-overdue-invoices": { title: "Factures impayées / en retard", description: "Trouver les factures avec un solde ouvert et les montants en retard." },
    "payments-received": { title: "Paiements reçus", description: "Analyser les paiements par date, facture, client et mode de paiement." },
    "sales-by-customer": { title: "Ventes par client", description: "Voir les montants facturés, payés et ouverts par client." },
    "sales-by-item": { title: "Ventes par article", description: "Mesurer la quantité vendue et la valeur facturée par article du catalogue." },
    "tax-summary": { title: "Synthèse TVA", description: "Résumer la base imposable, le montant de TVA et le nombre de factures par profil fiscal." },
  },
};
