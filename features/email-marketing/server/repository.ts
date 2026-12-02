import "server-only";

import type { CampaignTranslation } from "@/features/email-marketing/content";
import type { AudienceFilters } from "@/features/email-marketing/schemas";
import type { PendingRecipient, RecipientStore } from "@/features/email-marketing/server/engine";
import type { Locale } from "@/lib/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SupabaseClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export type CampaignStatus = "draft" | "sending" | "sent";
export type RecipientStatus = "pending" | "sent" | "failed" | "cancelled";

export type CampaignSummary = {
  id: string;
  name: string;
  status: CampaignStatus;
  defaultLocale: Locale;
  locales: Locale[];
  recipientCount: number;
  sentAt: string | null;
  createdAt: string;
};

export type CampaignDetail = {
  id: string;
  tenantId: string;
  name: string;
  status: CampaignStatus;
  defaultLocale: Locale;
  audience: AudienceFilters;
  sentAt: string | null;
  updatedAt: string;
  translations: CampaignTranslation[];
};

const counted = (value: unknown) => (Array.isArray(value) ? Number((value[0] as { count?: number } | undefined)?.count ?? 0) : 0);

export async function listCampaigns(tenantId: string, search?: string): Promise<CampaignSummary[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("marketing_campaigns")
    .select("id, name, status, default_locale, sent_at, created_at, translations:marketing_campaign_translations(locale), recipients:marketing_campaign_recipients(count)")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });
  if (search?.trim()) query = query.ilike("name", `%${search.trim()}%`);

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    status: row.status as CampaignStatus,
    defaultLocale: row.default_locale as Locale,
    locales: ((row.translations ?? []) as Array<{ locale: Locale }>).map((entry) => entry.locale),
    recipientCount: counted(row.recipients),
    sentAt: row.sent_at,
    createdAt: row.created_at,
  }));
}

export async function getCampaign(tenantId: string, campaignId: string, client?: SupabaseClient): Promise<CampaignDetail | null> {
  const supabase = client ?? (await createSupabaseServerClient());
  const { data, error } = await supabase
    .from("marketing_campaigns")
    .select("id, tenant_id, name, status, default_locale, audience, sent_at, updated_at, translations:marketing_campaign_translations(locale, subject, body)")
    .eq("tenant_id", tenantId)
    .eq("id", campaignId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  return {
    id: data.id,
    tenantId: data.tenant_id,
    name: data.name,
    status: data.status as CampaignStatus,
    defaultLocale: data.default_locale as Locale,
    audience: (data.audience ?? {}) as AudienceFilters,
    sentAt: data.sent_at,
    updatedAt: data.updated_at,
    translations: (data.translations ?? []) as CampaignTranslation[],
  };
}

export async function getRecipientCounts(tenantId: string, campaignId: string) {
  const supabase = await createSupabaseServerClient();
  const statuses: RecipientStatus[] = ["pending", "sent", "failed", "cancelled"];
  const results = await Promise.all(
    statuses.map((status) =>
      supabase
        .from("marketing_campaign_recipients")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("campaign_id", campaignId)
        .eq("status", status),
    ),
  );
  const counts = {} as Record<RecipientStatus, number>;
  results.forEach((result, index) => {
    if (result.error) throw result.error;
    counts[statuses[index]] = result.count ?? 0;
  });
  return counts;
}

// shortcut: shows the first 500 recipients (failed first); add paging when campaigns go past that.
export async function listRecipients(tenantId: string, campaignId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("marketing_campaign_recipients")
    .select("id, email, name, status, error, updated_at")
    .eq("tenant_id", tenantId)
    .eq("campaign_id", campaignId)
    .order("status")
    .order("email")
    .limit(500);
  if (error) throw error;
  return data ?? [];
}

/** Active customers with an email who consented and did not opt out, narrowed by group and language. */
function audienceQuery(supabase: SupabaseClient, tenantId: string, filters: AudienceFilters, columns: string, head = false) {
  let query = supabase
    .from("customers")
    .select(columns, head ? { count: "exact", head: true } : { count: "exact" })
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .not("email", "is", null)
    .neq("email", "")
    .not("marketing_consent_at", "is", null)
    .is("marketing_opt_out_at", null);
  if (filters.customerGroupId) query = query.eq("customer_group_id", filters.customerGroupId);
  if (filters.locale) query = query.eq("preferred_locale", filters.locale);
  return query;
}

export async function getAudiencePreview(tenantId: string, filters: AudienceFilters) {
  const supabase = await createSupabaseServerClient();
  const [audience, consented, active] = await Promise.all([
    audienceQuery(supabase, tenantId, filters, "id, display_name, email").order("display_name").limit(8),
    supabase.from("customers").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).not("marketing_consent_at", "is", null).is("marketing_opt_out_at", null),
    supabase.from("customers").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).eq("is_active", true),
  ]);
  for (const result of [audience, consented, active]) if (result.error) throw result.error;

  return {
    count: audience.count ?? 0,
    sample: (audience.data ?? []) as unknown as Array<{ id: string; display_name: string; email: string }>,
    consentedTotal: consented.count ?? 0,
    activeTotal: active.count ?? 0,
  };
}

// shortcut: loads the whole audience in one query (PostgREST caps at its max-rows, 1000 by default); page through it once a tenant has more consented customers.
export async function loadAudience(supabase: SupabaseClient, tenantId: string, filters: AudienceFilters) {
  const { data, error } = await audienceQuery(supabase, tenantId, filters, "id, display_name, email, preferred_locale");
  if (error) throw error;
  return ((data ?? []) as unknown as Array<{ id: string; display_name: string; email: string; preferred_locale: Locale }>).map((row) => ({
    customerId: row.id,
    name: row.display_name,
    email: row.email.trim().toLowerCase(),
    locale: row.preferred_locale,
  }));
}

export async function getSenderTenant(supabase: SupabaseClient, tenantId: string) {
  const { data, error } = await supabase
    .from("tenants")
    .select("name, email, address_line1, address_line2, postal_code, city, country")
    .eq("id", tenantId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("tenant-not-found");
  return data;
}

export function createRecipientStore(supabase: SupabaseClient, tenantId: string, campaignId: string): RecipientStore {
  const scope = () => supabase.from("marketing_campaign_recipients");
  const fail = (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  };
  let pendingEmails = new Map<string, string>();

  return {
    async nextPending(limit) {
      const { data, error } = await scope()
        .select("id, customer_id, email, name, locale")
        .eq("tenant_id", tenantId)
        .eq("campaign_id", campaignId)
        .eq("status", "pending")
        .order("id")
        .limit(limit);
      fail(error);
      pendingEmails = new Map((data ?? []).map((row) => [row.id, row.email]));
      return (data ?? []).map(
        (row): PendingRecipient => ({ id: row.id, customerId: row.customer_id, email: row.email, name: row.name, locale: row.locale as Locale }),
      );
    },
    async stillEligible(customerIds) {
      if (!customerIds.length) return new Set();
      const { data, error } = await supabase
        .from("customers")
        .select("id")
        .eq("tenant_id", tenantId)
        .in("id", customerIds)
        .eq("is_active", true)
        .not("marketing_consent_at", "is", null)
        .is("marketing_opt_out_at", null);
      fail(error);
      return new Set((data ?? []).map((row) => row.id));
    },
    async markCancelled(ids, reason) {
      const { error } = await scope().update({ status: "cancelled", error: reason }).eq("tenant_id", tenantId).in("id", ids);
      fail(error);
    },
    async markFailed(ids, reason) {
      const { error } = await scope().update({ status: "failed", error: reason }).eq("tenant_id", tenantId).in("id", ids);
      fail(error);
    },
    async markSent(rows) {
      // One upsert records a different provider id per row; email/campaign are repeated only to satisfy NOT NULL on the insert path.
      const sentAt = new Date().toISOString();
      const { error } = await scope().upsert(
        rows.map((row) => ({
          id: row.id,
          tenant_id: tenantId,
          campaign_id: campaignId,
          email: pendingEmails.get(row.id) ?? "",
          status: "sent",
          provider_message_id: row.providerMessageId,
          sent_at: sentAt,
          error: null,
        })),
        { onConflict: "id" },
      );
      fail(error);
    },
  };
}

/** Tenant name, address and website for the preview footer and template links. */
export async function getTenantSenderInfo(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("tenants")
    .select("name, website, address_line1, address_line2, postal_code, city, country")
    .eq("id", tenantId)
    .maybeSingle();
  if (error) throw error;
  return data;
}
