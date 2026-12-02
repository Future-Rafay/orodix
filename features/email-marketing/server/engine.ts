import { createHash } from "node:crypto";

import {
  createUnsubscribeToken,
  isUndeliverableEmail,
  pickTranslation,
  renderCampaignEmail,
  type CampaignTranslation,
  type SenderInfo,
} from "@/features/email-marketing/content";
import type { BatchEmailMessage } from "@/lib/email/resend-client";
import type { Locale } from "@/lib/i18n";

export const MARKETING_BATCH_SIZE = 100;

export type PendingRecipient = { id: string; customerId: string | null; email: string; name: string | null; locale: Locale };

export type SendContext = {
  tenantId: string;
  campaignId: string;
  defaultLocale: Locale;
  translations: CampaignTranslation[];
  sender: SenderInfo;
  from: string;
  replyTo: string[];
  appBaseUrl: string;
  unsubscribeSecret: string;
};

/** The database side of sending, kept behind an interface so the loop is testable without Supabase or Resend. */
export type RecipientStore = {
  nextPending(limit: number): Promise<PendingRecipient[]>;
  /** Of the given customer ids, those still consented and not opted out. */
  stillEligible(customerIds: string[]): Promise<Set<string>>;
  markCancelled(ids: string[], reason: string): Promise<void>;
  markFailed(ids: string[], reason: string): Promise<void>;
  markSent(rows: Array<{ id: string; providerMessageId: string | null }>): Promise<void>;
};

export type DeliverBatch = (messages: BatchEmailMessage[], idempotencyKey: string) => Promise<string[]>;

export type SendCounts = { sent: number; failed: number; cancelled: number };

export function buildUnsubscribeUrls(appBaseUrl: string, locale: Locale, token: string) {
  const base = appBaseUrl.replace(/\/+$/, "");
  const encoded = encodeURIComponent(token);
  return {
    page: `${base}/${locale}/unsubscribe?token=${encoded}`,
    oneClick: `${base}/api/marketing/unsubscribe?token=${encoded}&locale=${locale}`,
  };
}

export function buildMessage(context: SendContext, recipient: PendingRecipient & { customerId: string }): BatchEmailMessage | null {
  const translation = pickTranslation(context.translations, recipient.locale, context.defaultLocale);
  if (!translation) return null;
  const token = createUnsubscribeToken(context.tenantId, recipient.customerId, context.unsubscribeSecret);
  const urls = buildUnsubscribeUrls(context.appBaseUrl, translation.locale, token);
  const email = renderCampaignEmail({ translation, recipient, sender: context.sender, unsubscribeUrl: urls.page });
  return {
    from: context.from,
    to: [recipient.email],
    replyTo: context.replyTo,
    subject: email.subject,
    html: email.html,
    text: email.text,
    // RFC 8058 one-click unsubscribe, required by Gmail and Yahoo for bulk senders.
    headers: { "List-Unsubscribe": `<${urls.oneClick}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

/**
 * Sends every pending recipient in batches of 100. A batch leaves "pending" only after Resend accepted it,
 * so a crash or timeout can be resumed, and a resent batch reuses its idempotency key instead of emailing twice.
 */
// shortcut: runs inside the admin request; past a few thousand recipients it can hit the function time limit and the manager presses "Resume sending". Move to a queue or cron worker when lists grow that large.
export async function deliverPendingRecipients(context: SendContext, store: RecipientStore, deliver: DeliverBatch): Promise<SendCounts> {
  const counts: SendCounts = { sent: 0, failed: 0, cancelled: 0 };

  for (;;) {
    const chunk = await store.nextPending(MARKETING_BATCH_SIZE);
    if (!chunk.length) break;

    // Consent is re-checked at send time: a resume can run long after the recipient list was saved.
    const eligible = await store.stillEligible(chunk.flatMap((recipient) => (recipient.customerId ? [recipient.customerId] : [])));
    const withCustomer = chunk.filter((recipient): recipient is PendingRecipient & { customerId: string } => Boolean(recipient.customerId));
    const cancelled = chunk.filter((recipient) => !recipient.customerId || !eligible.has(recipient.customerId)).map((recipient) => recipient.id);
    if (cancelled.length) {
      await store.markCancelled(cancelled, "NOT_IN_AUDIENCE");
      counts.cancelled += cancelled.length;
    }

    const active = withCustomer.filter((recipient) => eligible.has(recipient.customerId));
    const prepared = active.map((recipient) => ({
      recipient,
      message: isUndeliverableEmail(recipient.email) ? null : buildMessage(context, recipient),
    }));
    const failedIds = prepared.filter((entry) => !entry.message).map((entry) => entry.recipient.id);
    if (failedIds.length) {
      await store.markFailed(failedIds, "UNDELIVERABLE_ADDRESS");
      counts.failed += failedIds.length;
    }

    const sendable = prepared.filter((entry): entry is { recipient: typeof entry.recipient; message: BatchEmailMessage } => Boolean(entry.message));
    if (!sendable.length) continue;

    const ids = sendable.map((entry) => entry.recipient.id);
    const key = `marketing-${context.campaignId}-${createHash("sha256").update(ids.join(",")).digest("hex").slice(0, 32)}`;
    let providerIds: string[];
    try {
      providerIds = await deliver(sendable.map((entry) => entry.message), key);
    } catch (error) {
      await store.markFailed(ids, (error instanceof Error ? error.message : "SEND_FAILED").slice(0, 500));
      counts.failed += ids.length;
      continue;
    }

    await store.markSent(ids.map((id, index) => ({ id, providerMessageId: providerIds[index] ?? null })));
    counts.sent += ids.length;
  }

  return counts;
}
