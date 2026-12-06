import { createHmac, timingSafeEqual } from "node:crypto";

import { EMAIL_TEXT_COLOR } from "@/features/email-marketing/email-colors";
import sanitizeHtml from "sanitize-html";

import type { Locale } from "@/lib/i18n";

export type CampaignTranslation = { locale: Locale; subject: string; body: string };
export type MergeRecipient = { name: string | null; email: string };
export type SenderInfo = { tenantName: string; postalAddress: string | null };

export const escapeHtml = (value: string) =>
  value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]!);

const fallbackName: Record<Locale, string> = { en: "customer", de: "Kundin, Kunde", fr: "client" };

function mergeValues(recipient: MergeRecipient, locale: Locale) {
  const name = recipient.name?.trim() || fallbackName[locale];
  return { name, first_name: recipient.name?.trim().split(/\s+/)[0] || name, email: recipient.email };
}

/** Replaces {{name}}, {{first_name}} and {{email}}; `escape` HTML-escapes the values for HTML bodies. */
export function applyMergeFields(template: string, recipient: MergeRecipient, locale: Locale, escape = false) {
  const values = mergeValues(recipient, locale);
  return template.replace(/\{\{\s*(name|first_name|email)\s*\}\}/g, (_match, field: keyof typeof values) =>
    escape ? escapeHtml(values[field]) : values[field],
  );
}

const colorValue = [/^#[0-9a-f]{3,8}$/i, /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*(?:0|1|0?\.\d+)\s*)?\)$/i];

/** Allows only the tags the editor produces; images must be https. Runs on save and again on send. */
export function sanitizeCampaignHtml(html: string) {
  return sanitizeHtml(html, {
    allowedTags: ["p", "br", "h1", "h2", "h3", "ul", "ol", "li", "strong", "em", "s", "u", "blockquote", "hr", "a", "img", "span"],
    allowedAttributes: { a: ["href"], img: ["src", "alt"], span: ["style"] },
    allowedStyles: { span: { color: colorValue } },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["https"] },
  }).trim();
}

// Email clients ignore stylesheets, so the sanitized tags get inline styles.
function inlineEmailStyles(html: string) {
  const heading = (size: number) => `margin:24px 0 12px;font-size:${size}px;line-height:1.25;font-weight:700;color:${EMAIL_TEXT_COLOR}`;
  return html
    .replaceAll("<h1>", `<h1 style="${heading(26)}">`)
    .replaceAll("<h2>", `<h2 style="${heading(21)}">`)
    .replaceAll("<h3>", `<h3 style="${heading(18)}">`)
    .replaceAll("<p>", '<p style="margin:0 0 16px">')
    .replaceAll("<blockquote>", '<blockquote style="margin:0 0 16px;padding-left:16px;border-left:4px solid #d4d4d8">')
    .replaceAll("<hr />", '<hr style="border:0;border-top:1px solid #e4e4e7;margin:24px 0" />')
    .replaceAll("<a ", '<a style="color:#1d4ed8" ')
    .replaceAll("<img ", '<img style="display:block;max-width:100%;height:auto;border:0;margin:0 0 16px" width="536" ');
}

export function isHtmlBody(body: string) {
  return /<[a-z][\s\S]*>/i.test(body);
}

export function htmlToText(html: string) {
  return sanitizeHtml(html.replace(/<\/(p|h[1-3]|li|blockquote)>|<br\s*\/?>/gi, "\n"), { allowedTags: [], allowedAttributes: {} })
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n\n").trim();
}

const urlPattern = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;

/**
 * Campaign bodies are plain text: everything is HTML-escaped, blank lines start a new paragraph and
 * http(s) URLs become links. No author-supplied HTML reaches the email, so no sanitizer is needed.
 */
export function plainTextToEmailHtml(text: string) {
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => {
      const html = escapeHtml(paragraph)
        .replace(urlPattern, (url) => `<a href="${url}" style="color:#1d4ed8">${url}</a>`)
        .replace(/\n/g, "<br />");
      return `<p style="margin:0 0 16px">${html}</p>`;
    })
    .join("");
}

/** Recipient's own language first, then the campaign default, then any translation that exists. */
export function pickTranslation(translations: CampaignTranslation[], recipientLocale: Locale, defaultLocale: Locale) {
  return (
    translations.find((entry) => entry.locale === recipientLocale) ??
    translations.find((entry) => entry.locale === defaultLocale) ??
    translations[0] ??
    null
  );
}

const footerCopy: Record<Locale, { reason: (tenant: string) => string; unsubscribe: string }> = {
  en: { reason: (tenant) => `You receive this email because you agreed to hear from ${tenant}.`, unsubscribe: "Unsubscribe" },
  de: { reason: (tenant) => `Sie erhalten diese E-Mail, weil Sie Neuigkeiten von ${tenant} zugestimmt haben.`, unsubscribe: "Abmelden" },
  fr: { reason: (tenant) => `Vous recevez cet e-mail car vous avez accepté de recevoir des nouvelles de ${tenant}.`, unsubscribe: "Se désabonner" },
};

export function renderCampaignEmail(params: {
  translation: CampaignTranslation;
  recipient: MergeRecipient;
  sender: SenderInfo;
  unsubscribeUrl: string;
}) {
  const { translation, recipient, sender, unsubscribeUrl } = params;
  const locale = translation.locale;
  const copy = footerCopy[locale];
  const subject = applyMergeFields(translation.subject, recipient, locale).replace(/[\r\n]+/g, " ").trim();
  // Drafts written before the rich editor are plain text and keep rendering as before.
  const htmlBody = isHtmlBody(translation.body);
  const bodyHtml = htmlBody
    ? inlineEmailStyles(sanitizeCampaignHtml(applyMergeFields(translation.body, recipient, locale, true)))
    : plainTextToEmailHtml(applyMergeFields(translation.body, recipient, locale));
  const bodyText = htmlBody ? htmlToText(bodyHtml) : applyMergeFields(translation.body, recipient, locale);
  const footerLines = [sender.tenantName, sender.postalAddress, copy.reason(sender.tenantName)].filter(Boolean) as string[];

  const html = `<!doctype html><html lang="${locale}"><body style="margin:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<div style="max-width:600px;margin:0 auto;padding:24px">
<div style="background:#ffffff;border-radius:12px;padding:32px;font-size:15px;line-height:1.6">${bodyHtml}</div>
<div style="padding:16px 8px;font-size:12px;line-height:1.5;color:#71717a">
${footerLines.map((line) => `<div>${escapeHtml(line)}</div>`).join("")}
<div style="margin-top:8px"><a href="${escapeHtml(unsubscribeUrl)}" style="color:#71717a">${copy.unsubscribe}</a></div>
</div></div></body></html>`;

  const text = `${bodyText.trim()}\n\n--\n${footerLines.join("\n")}\n${copy.unsubscribe}: ${unsubscribeUrl}`;
  return { subject, html, text };
}

// RFC 2606/6761 reserved domains never receive mail, and Resend rejects the whole batch if one appears.
export function isUndeliverableEmail(email: string) {
  const domain = email.split("@").pop()?.toLowerCase() ?? "";
  return !email.includes("@") || /(^|\.)(test|example|invalid|localhost)$/.test(domain) || /(^|\.)example\.(com|net|org)$/.test(domain);
}

const sign = (payload: string, secret: string) =>
  createHmac("sha256", secret).update(`marketing-unsubscribe:${payload}`).digest("base64url");

/** Token = tenantId.customerId.signature, so an unsubscribe link only works for the customer it was sent to. */
export function createUnsubscribeToken(tenantId: string, customerId: string, secret: string) {
  return `${tenantId}.${customerId}.${sign(`${tenantId}.${customerId}`, secret)}`;
}

export function verifyUnsubscribeToken(token: string, secret: string) {
  const [tenantId, customerId, signature] = token.split(".");
  if (!tenantId || !customerId || !signature) return null;
  const expected = Buffer.from(sign(`${tenantId}.${customerId}`, secret));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual) ? { tenantId, customerId } : null;
}

export function formatPostalAddress(tenant: {
  address_line1: string | null;
  address_line2: string | null;
  postal_code: string | null;
  city: string | null;
  country: string | null;
}) {
  const cityLine = [tenant.postal_code, tenant.city].filter(Boolean).join(" ");
  const parts = [tenant.address_line1, tenant.address_line2, cityLine, tenant.country].filter((part) => part && part.trim());
  return parts.length ? parts.join(", ") : null;
}
