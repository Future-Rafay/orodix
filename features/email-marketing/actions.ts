"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { logActionError } from "@/features/_shared/server/action-logger";
import { formatPostalAddress, isHtmlBody, sanitizeCampaignHtml, verifyUnsubscribeToken } from "@/features/email-marketing/content";
import { audienceSchema, campaignDraftSchema, type AudienceFilters, type CampaignDraftValues } from "@/features/email-marketing/schemas";
import { buildMessage, deliverPendingRecipients, type SendContext, type SendCounts } from "@/features/email-marketing/server/engine";
import { createRecipientStore, getCampaign, getSenderTenant, loadAudience } from "@/features/email-marketing/server/repository";
import { buildLocalePath } from "@/lib/auth/paths";
import { getMarketingEmailEnv, getUnsubscribeSecret } from "@/lib/env";
import type { Locale } from "@/lib/i18n";
import { sendResendBatch, sendResendEmail } from "@/lib/resend";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

const campaignsPath = "/customers/campaigns";
const managerRoles = ["owner", "admin", "manager"];
const STALE_SENDING_MS = 10 * 60_000;

async function requireManager(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("forbidden");

  const { data: membership, error } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("is_active", true)
    .eq("tenant_id", tenantId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!membership || !managerRoles.includes(membership.role)) throw new Error("forbidden");
  return { supabase, user };
}

function failure(action: string, error: unknown): { ok: false; error: string } {
  const message = error instanceof Error ? error.message : (error as { message?: string })?.message ?? "unexpected-error";
  logActionError({ action, error: message });
  // A ZodError from env parsing means the sender address or API key is not configured.
  return { ok: false, error: error instanceof Error && error.name === "ZodError" ? "missing-email-configuration" : message };
}

function revalidateCampaigns(locale: Locale, campaignId?: string) {
  revalidatePath(buildLocalePath(locale, campaignsPath));
  if (campaignId) revalidatePath(buildLocalePath(locale, `${campaignsPath}/${campaignId}`));
}

export async function saveCampaignDraftAction(params: {
  locale: Locale;
  tenantId: string;
  campaignId?: string;
  values: CampaignDraftValues;
}): Promise<Result<{ id: string }>> {
  const parsed = campaignDraftSchema.safeParse(params.values);
  if (!parsed.success) return { ok: false, error: "validation" };

  try {
    const { supabase, user } = await requireManager(params.tenantId);
    let campaignId = params.campaignId;

    if (campaignId) {
      const { data, error } = await supabase
        .from("marketing_campaigns")
        .update({ name: parsed.data.name, default_locale: parsed.data.defaultLocale })
        .eq("tenant_id", params.tenantId)
        .eq("id", campaignId)
        .eq("status", "draft")
        .select("id");
      if (error) throw error;
      if (!data?.length) return { ok: false, error: "campaign-not-draft" };
    } else {
      const { data, error } = await supabase
        .from("marketing_campaigns")
        .insert({ tenant_id: params.tenantId, name: parsed.data.name, default_locale: parsed.data.defaultLocale, created_by: user.id })
        .select("id")
        .single();
      if (error) throw error;
      campaignId = data.id as string;
    }

    const keep = parsed.data.translations.map((entry) => entry.locale);
    const { error: upsertError } = await supabase.from("marketing_campaign_translations").upsert(
      parsed.data.translations.map((entry) => ({
        tenant_id: params.tenantId,
        campaign_id: campaignId,
        locale: entry.locale,
        subject: entry.subject,
        body: isHtmlBody(entry.body) ? sanitizeCampaignHtml(entry.body) : entry.body,
      })),
      { onConflict: "campaign_id,locale" },
    );
    if (upsertError) throw upsertError;

    const { error: pruneError } = await supabase
      .from("marketing_campaign_translations")
      .delete()
      .eq("tenant_id", params.tenantId)
      .eq("campaign_id", campaignId)
      .not("locale", "in", `(${keep.join(",")})`);
    if (pruneError) throw pruneError;

    revalidateCampaigns(params.locale, campaignId);
    return { ok: true, data: { id: campaignId! } };
  } catch (error) {
    return failure("saveCampaignDraft", error);
  }
}

export async function deleteCampaignDraftAction(params: { locale: Locale; tenantId: string; campaignId: string }): Promise<Result> {
  try {
    const { supabase } = await requireManager(params.tenantId);
    // Only drafts can be deleted: sent campaigns are kept as a record of who was emailed.
    const { data, error } = await supabase
      .from("marketing_campaigns")
      .delete()
      .eq("tenant_id", params.tenantId)
      .eq("id", params.campaignId)
      .eq("status", "draft")
      .select("id");
    if (error) throw error;
    if (!data?.length) return { ok: false, error: "campaign-not-draft" };
  } catch (error) {
    return failure("deleteCampaignDraft", error);
  }
  revalidateCampaigns(params.locale);
  redirect(buildLocalePath(params.locale, campaignsPath));
}

async function buildSendContext(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, tenantId: string, campaignId: string) {
  const env = getMarketingEmailEnv();
  const [campaign, tenant] = await Promise.all([getCampaign(tenantId, campaignId, supabase), getSenderTenant(supabase, tenantId)]);
  if (!campaign) throw new Error("campaign-not-found");
  const displayName = tenant.name.replace(/[<>"\r\n]/g, "").trim();

  const context: SendContext = {
    tenantId,
    campaignId,
    defaultLocale: campaign.defaultLocale,
    translations: campaign.translations,
    sender: { tenantName: tenant.name, postalAddress: formatPostalAddress(tenant) },
    from: `${displayName} <${env.MARKETING_EMAIL_FROM}>`,
    replyTo: [tenant.email || env.EMAIL_REPLY_TO].filter((value): value is string => Boolean(value)),
    appBaseUrl: env.APP_BASE_URL,
    unsubscribeSecret: getUnsubscribeSecret(),
  };
  return { campaign, context };
}

export async function sendCampaignTestAction(params: { tenantId: string; campaignId: string; locale: Locale }): Promise<Result<{ email: string }>> {
  try {
    const { supabase, user } = await requireManager(params.tenantId);
    if (!user.email) return { ok: false, error: "missing-user-email" };
    const { context } = await buildSendContext(supabase, params.tenantId, params.campaignId);
    const message = buildMessage(context, {
      id: "test",
      customerId: "test",
      email: user.email,
      name: (user.user_metadata?.full_name as string | undefined) ?? null,
      locale: params.locale,
    });
    if (!message) return { ok: false, error: "campaign-has-no-content" };
    await sendResendEmail({ ...message, subject: `[Test] ${message.subject}` });
    return { ok: true, data: { email: user.email } };
  } catch (error) {
    return failure("sendCampaignTest", error);
  }
}

async function finishSending(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, tenantId: string, campaignId: string) {
  const { error } = await supabase
    .from("marketing_campaigns")
    .update({ status: "sent", sent_at: new Date().toISOString() })
    .eq("tenant_id", tenantId)
    .eq("id", campaignId);
  if (error) throw error;
}

export async function sendCampaignAction(params: {
  locale: Locale;
  tenantId: string;
  campaignId: string;
  filters: AudienceFilters;
}): Promise<Result<SendCounts>> {
  const filters = audienceSchema.safeParse(params.filters);
  if (!filters.success) return { ok: false, error: "validation" };

  // Set while the campaign is claimed but has no recipients yet: a failure then must put it back to draft,
  // otherwise it stays "sending" with nobody to send to and a later resume marks it "sent".
  let releaseClaim: (() => PromiseLike<unknown>) | null = null;
  try {
    const { supabase } = await requireManager(params.tenantId);
    const { context } = await buildSendContext(supabase, params.tenantId, params.campaignId);

    // Claim the draft first so a double click or a second manager cannot send it twice.
    const { data: claimed, error: claimError } = await supabase
      .from("marketing_campaigns")
      .update({ status: "sending", audience: filters.data })
      .eq("tenant_id", params.tenantId)
      .eq("id", params.campaignId)
      .eq("status", "draft")
      .select("id");
    if (claimError) throw claimError;
    if (!claimed?.length) return { ok: false, error: "campaign-not-draft" };
    releaseClaim = () =>
      supabase.from("marketing_campaigns").update({ status: "draft" }).eq("tenant_id", params.tenantId).eq("id", params.campaignId);

    const audience = await loadAudience(supabase, params.tenantId, filters.data);
    if (!audience.length) {
      await releaseClaim();
      return { ok: false, error: "no-recipients" };
    }

    const { error: insertError } = await supabase.from("marketing_campaign_recipients").upsert(
      audience.map((recipient) => ({
        tenant_id: params.tenantId,
        campaign_id: params.campaignId,
        customer_id: recipient.customerId,
        email: recipient.email,
        name: recipient.name,
        locale: recipient.locale,
      })),
      { onConflict: "campaign_id,email", ignoreDuplicates: true },
    );
    if (insertError) throw insertError;
    releaseClaim = null;

    const counts = await deliverPendingRecipients(context, createRecipientStore(supabase, params.tenantId, params.campaignId), sendResendBatch);
    await finishSending(supabase, params.tenantId, params.campaignId);
    revalidateCampaigns(params.locale, params.campaignId);
    return { ok: true, data: counts };
  } catch (error) {
    if (releaseClaim) await releaseClaim();
    revalidateCampaigns(params.locale, params.campaignId);
    return failure("sendCampaign", error);
  }
}

/** Resumes an interrupted send and retries failed recipients. Safe to repeat: accepted batches reuse their idempotency key. */
export async function resumeCampaignAction(params: { locale: Locale; tenantId: string; campaignId: string }): Promise<Result<SendCounts>> {
  try {
    const { supabase } = await requireManager(params.tenantId);
    const { campaign, context } = await buildSendContext(supabase, params.tenantId, params.campaignId);
    const stale = campaign.status === "sending" && Date.now() - new Date(campaign.updatedAt).getTime() > STALE_SENDING_MS;
    if (campaign.status !== "sent" && !stale) return { ok: false, error: "campaign-not-resumable" };

    const { data: claimed, error: claimError } = await supabase
      .from("marketing_campaigns")
      .update({ status: "sending" })
      .eq("tenant_id", params.tenantId)
      .eq("id", params.campaignId)
      .eq("updated_at", campaign.updatedAt)
      .select("id");
    if (claimError) throw claimError;
    if (!claimed?.length) return { ok: false, error: "campaign-not-resumable" };

    const { error: resetError } = await supabase
      .from("marketing_campaign_recipients")
      .update({ status: "pending", error: null })
      .eq("tenant_id", params.tenantId)
      .eq("campaign_id", params.campaignId)
      .eq("status", "failed")
      .neq("error", "UNDELIVERABLE_ADDRESS");
    if (resetError) throw resetError;

    const counts = await deliverPendingRecipients(context, createRecipientStore(supabase, params.tenantId, params.campaignId), sendResendBatch);
    await finishSending(supabase, params.tenantId, params.campaignId);
    revalidateCampaigns(params.locale, params.campaignId);
    return { ok: true, data: counts };
  } catch (error) {
    revalidateCampaigns(params.locale, params.campaignId);
    return failure("resumeCampaign", error);
  }
}

/** Public: no session. The signed token names the one customer it may unsubscribe. */
export async function unsubscribeWithToken(token: string) {
  const parsed = verifyUnsubscribeToken(token, getUnsubscribeSecret());
  if (!parsed) return false;

  const admin = createSupabaseAdminClient();
  const now = new Date().toISOString();
  const { error } = await admin
    .from("customers")
    .update({ marketing_opt_out_at: now })
    .eq("tenant_id", parsed.tenantId)
    .eq("id", parsed.customerId)
    .is("marketing_opt_out_at", null);
  if (error) throw new Error(error.message);

  // A send still in progress must not email this customer any more.
  const { error: cancelError } = await admin
    .from("marketing_campaign_recipients")
    .update({ status: "cancelled", error: "OPTED_OUT" })
    .eq("tenant_id", parsed.tenantId)
    .eq("customer_id", parsed.customerId)
    .eq("status", "pending");
  if (cancelError) throw new Error(cancelError.message);
  return true;
}

export async function unsubscribeFormAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const locale = String(formData.get("locale") ?? "en") as Locale;
  let ok = false;
  try {
    ok = await unsubscribeWithToken(token);
  } catch (error) {
    logActionError({ action: "unsubscribe", error: error instanceof Error ? error.message : "unsubscribe-failed" });
  }
  redirect(`${buildLocalePath(locale, "/unsubscribe")}?status=${ok ? "done" : "invalid"}`);
}

export async function duplicateCampaignAction(params: { locale: Locale; tenantId: string; campaignId: string }): Promise<Result> {
  let newId: string;
  try {
    const { supabase, user } = await requireManager(params.tenantId);
    const source = await getCampaign(params.tenantId, params.campaignId, supabase);
    if (!source) return { ok: false, error: "campaign-not-found" };
    const { data, error } = await supabase
      .from("marketing_campaigns")
      .insert({ tenant_id: params.tenantId, name: `${source.name} (copy)`.slice(0, 160), default_locale: source.defaultLocale, created_by: user.id })
      .select("id")
      .single();
    if (error) throw error;
    newId = data.id as string;
    if (source.translations.length) {
      const { error: copyError } = await supabase.from("marketing_campaign_translations").insert(
        source.translations.map((entry) => ({ tenant_id: params.tenantId, campaign_id: newId, locale: entry.locale, subject: entry.subject, body: entry.body })),
      );
      if (copyError) throw copyError;
    }
  } catch (error) {
    return failure("duplicateCampaign", error);
  }
  revalidateCampaigns(params.locale);
  redirect(buildLocalePath(params.locale, `${campaignsPath}/${newId}`));
}

/** Takes a failed address out of the campaign so "Retry failed" stops sending to it. */
export async function excludeRecipientAction(params: { locale: Locale; tenantId: string; campaignId: string; recipientId: string }): Promise<Result> {
  try {
    const { supabase } = await requireManager(params.tenantId);
    const { data, error } = await supabase
      .from("marketing_campaign_recipients")
      .update({ status: "cancelled", error: "EXCLUDED_BY_MANAGER" })
      .eq("tenant_id", params.tenantId)
      .eq("campaign_id", params.campaignId)
      .eq("id", params.recipientId)
      .eq("status", "failed")
      .select("id");
    if (error) throw error;
    if (!data?.length) return { ok: false, error: "recipient-not-excludable" };
    revalidateCampaigns(params.locale, params.campaignId);
    return { ok: true };
  } catch (error) {
    return failure("excludeRecipient", error);
  }
}
