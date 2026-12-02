import type { InvoiceDocumentModel } from "@/features/invoices/server/document-rendering";
import type { Locale } from "@/lib/i18n";

type InvoiceEmailContent = {
  subject: string;
  html: string;
  text: string;
  templateKey: string;
};

const messages = {
  en: {
    subject: (invoiceNumber: string, companyName: string) => `Invoice ${invoiceNumber} from ${companyName}`,
    greeting: (customerName: string) => `Hello ${customerName},`,
    intro: "Your invoice is attached as a PDF.",
    issueDate: "Issue date",
    dueDate: "Due date",
    total: "Total amount",
    paymentTerms: "Payment terms",
    closing: (companyName: string) => `Regards,\n${companyName}`,
  },
  de: {
    subject: (invoiceNumber: string, companyName: string) => `Rechnung ${invoiceNumber} von ${companyName}`,
    greeting: (customerName: string) => `Guten Tag ${customerName},`,
    intro: "Ihre Rechnung ist als PDF im Anhang enthalten.",
    issueDate: "Rechnungsdatum",
    dueDate: "Faelligkeitsdatum",
    total: "Gesamtbetrag",
    paymentTerms: "Zahlungsbedingung",
    closing: (companyName: string) => `Freundliche Gruesse\n${companyName}`,
  },
  fr: {
    subject: (invoiceNumber: string, companyName: string) => `Facture ${invoiceNumber} de ${companyName}`,
    greeting: (customerName: string) => `Bonjour ${customerName},`,
    intro: "Votre facture est jointe en PDF.",
    issueDate: "Date d'emission",
    dueDate: "Date d'echeance",
    total: "Montant total",
    paymentTerms: "Conditions de paiement",
    closing: (companyName: string) => `Cordialement,\n${companyName}`,
  },
} as const;

export function getInvoiceEmailLocaleMessages(locale: Locale) {
  return messages[locale];
}

export function buildInvoiceEmailSubject(params: {
  locale: Locale;
  invoiceNumber: string;
  companyName: string;
}) {
  return messages[params.locale].subject(params.invoiceNumber, params.companyName);
}

export function buildInvoiceEmailTemplate(params: {
  model: InvoiceDocumentModel;
  issueDate: string;
  dueDate: string;
  total: string;
}): InvoiceEmailContent {
  const localeMessages = messages[params.model.locale];
  const customerName = params.model.customerName === "-" ? params.model.companyName : params.model.customerName;
  const paymentTermsBlock = params.model.paymentTermsName
    ? `<p><strong>${localeMessages.paymentTerms}:</strong> ${params.model.paymentTermsName}</p>`
    : "";

  return {
    templateKey: "invoice-sent",
    subject: localeMessages.subject(params.model.documentNumberLabel, params.model.companyName),
    html: [
      `<p>${localeMessages.greeting(customerName)}</p>`,
      `<p>${localeMessages.intro}</p>`,
      "<ul>",
      `<li><strong>${localeMessages.issueDate}:</strong> ${params.issueDate}</li>`,
      `<li><strong>${localeMessages.dueDate}:</strong> ${params.dueDate}</li>`,
      `<li><strong>${localeMessages.total}:</strong> ${params.total}</li>`,
      "</ul>",
      paymentTermsBlock,
      `<p>${localeMessages.closing(params.model.companyName).replace("\n", "<br />")}</p>`,
    ].join(""),
    text: [
      localeMessages.greeting(customerName),
      localeMessages.intro,
      `${localeMessages.issueDate}: ${params.issueDate}`,
      `${localeMessages.dueDate}: ${params.dueDate}`,
      `${localeMessages.total}: ${params.total}`,
      params.model.paymentTermsName ? `${localeMessages.paymentTerms}: ${params.model.paymentTermsName}` : null,
      "",
      localeMessages.closing(params.model.companyName),
    ]
      .filter(Boolean)
      .join("\n"),
  };
}
