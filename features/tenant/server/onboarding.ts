import type { Locale } from "@/lib/i18n";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type OnboardingRpcResult = {
  tenant_id: string;
  branch_id: string;
};

type OnboardingResult = {
  tenantId: string;
  branchId: string;
};

function normalizeSlug(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export async function onboardTenantForUser(params: {
  userId: string;
  companyName: string;
  locale: Locale;
}) {
  const admin = createSupabaseAdminClient();
  const baseSlug = normalizeSlug(params.companyName) || "workspace";
  const tenantSlug = `${baseSlug}-${params.userId.slice(0, 8)}`.slice(0, 60);

  const { data, error } = await admin.rpc("onboard_new_tenant", {
    p_company_name: params.companyName.trim(),
    p_default_locale: params.locale,
    p_slug: tenantSlug,
    p_user_id: params.userId,
  });

  if (error) {
    throw error;
  }

  const [result] = (data ?? []) as OnboardingRpcResult[];

  if (!result?.tenant_id) {
    throw new Error("Tenant onboarding did not return a tenant id.");
  }

  return {
    tenantId: result.tenant_id,
    branchId: result.branch_id,
  } satisfies OnboardingResult;
}

export async function createTenantWorkspaceForCurrentUser(params: {
  companyName: string;
  branchName: string;
  defaultLocale: Locale;
  country: string;
  defaultCurrency: string;
}) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("forbidden");
  }

  const { data: existingMembership, error: membershipError } = await supabase
    .from("tenant_memberships")
    .select("tenant_id")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (membershipError) {
    throw membershipError;
  }

  if (existingMembership?.tenant_id) {
    throw new Error("already-onboarded");
  }

  const admin = createSupabaseAdminClient();
  const onboardingResult = await onboardTenantForUser({
    userId: user.id,
    companyName: params.companyName,
    locale: params.defaultLocale,
  });

  const { error: branchUpdateError } = await admin
    .from("branches")
    .update({
      name: params.branchName.trim(),
    })
    .eq("tenant_id", onboardingResult.tenantId)
    .eq("id", onboardingResult.branchId);

  if (branchUpdateError) {
    throw branchUpdateError;
  }

  const { error: tenantUpdateError } = await admin
    .from("tenants")
    .update({
      name: params.companyName.trim(),
      legal_name: params.companyName.trim(),
      country: params.country.trim(),
      default_currency: params.defaultCurrency.trim().toUpperCase(),
      default_locale: params.defaultLocale,
      timezone: "Europe/Zurich",
    })
    .eq("id", onboardingResult.tenantId);

  if (tenantUpdateError) {
    throw tenantUpdateError;
  }

  await admin.auth.admin.updateUserById(user.id, {
    user_metadata: {
      ...user.user_metadata,
      full_name: user.user_metadata.full_name ?? user.user_metadata.name ?? null,
      company_name: params.companyName.trim(),
      preferred_locale: params.defaultLocale,
      country: params.country.trim(),
      default_currency: params.defaultCurrency.trim().toUpperCase(),
    },
  });

  return {
    tenantId: onboardingResult.tenantId,
    branchId: onboardingResult.branchId,
  } satisfies OnboardingResult;
}
