import { redirect } from "next/navigation";

import { getServerAuthSession } from "@/lib/auth/session";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { BranchSummary, CurrentTenantContextValue, MembershipRole, TenantSummary } from "@/features/tenant/types";

type MembershipRow = {
  role: MembershipRole;
  tenant_id: string;
  tenant:
    | {
        id: string;
        name: string;
        slug: string;
        default_locale: string;
      }
    | {
        id: string;
        name: string;
        slug: string;
        default_locale: string;
      }[]
    | null;
};

type BranchRow = {
  id: string;
  code: string;
  name: string;
  is_default: boolean;
};

export async function loadCurrentUserMembership() {
  const supabase = await createSupabaseServerClient();
  const { user } = await getServerAuthSession();

  if (!user) {
    return null;
  }

  const { data, error } = await supabase
    .from("tenant_memberships")
    .select("tenant_id, role")
    .eq("is_active", true)
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export async function loadCurrentTenantContext(): Promise<CurrentTenantContextValue> {
  const supabase = await createSupabaseServerClient();
  const authState = await getServerAuthSession();
  const { user } = authState;

  if (!user) {
    return {
      currentTenant: null,
      currentMembershipRole: null,
      currentBranch: null,
      currentUserId: null,
      currentUserEmail: null,
      currentUserName: null,
    };
  }

  const { data: membership, error: membershipError } = await supabase
    .from("tenant_memberships")
    .select("role, tenant_id, tenant:tenants(id, name, slug, default_locale)")
    .eq("is_active", true)
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (membershipError) {
    throw membershipError;
  }

  const membershipRow = membership as unknown as MembershipRow | null;
  const tenantRelation = membershipRow?.tenant;
  const tenantRecord = Array.isArray(tenantRelation) ? tenantRelation[0] : tenantRelation;

  if (!membershipRow || !tenantRecord) {
    return {
      currentTenant: null,
      currentMembershipRole: null,
      currentBranch: null,
      currentUserId: user.id,
      currentUserEmail: user.email ?? null,
      currentUserName: authState.userDisplayName,
    };
  }

  const { data: branch, error: branchError } = await supabase
    .from("branches")
    .select("id, code, name, is_default")
    .eq("tenant_id", membershipRow.tenant_id)
    .eq("is_default", true)
    .limit(1)
    .maybeSingle();

  if (branchError) {
    throw branchError;
  }

  const branchRow = (branch ?? null) as BranchRow | null;

  const tenant: TenantSummary = {
    id: tenantRecord.id,
    name: tenantRecord.name,
    slug: tenantRecord.slug,
    defaultLocale: tenantRecord.default_locale,
  };

  const currentBranch: BranchSummary | null = branchRow
    ? {
        id: branchRow.id,
        code: branchRow.code,
        name: branchRow.name,
        isDefault: branchRow.is_default,
      }
    : null;

  return {
    currentTenant: tenant,
    currentMembershipRole: membershipRow.role,
    currentBranch,
    currentUserId: user.id,
    currentUserEmail: user.email ?? null,
    currentUserName: authState.userDisplayName,
  };
}

export async function requireCurrentTenantContext(locale: Locale) {
  const context = await loadCurrentTenantContext();

  if (!context.currentUserEmail) {
    redirect(buildLocalePath(locale, "/login"));
  }

  if (!context.currentTenant || !context.currentMembershipRole) {
    redirect(buildLocalePath(locale, "/onboarding"));
  }

  return context as CurrentTenantContextValue & {
    currentTenant: TenantSummary;
    currentMembershipRole: MembershipRole;
    currentBranch: BranchSummary | null;
    currentUserId: string;
    currentUserEmail: string;
  };
}
