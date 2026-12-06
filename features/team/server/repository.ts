import "server-only";

import type { TenantRole } from "@/features/_shared/server/tenant-access";
import type { InvitableRole } from "@/features/team/roles";
import { getInvitationState } from "@/features/team/roles";
import { hashInvitationToken } from "@/features/team/server/tokens";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type TeamMember = {
  membershipId: string;
  userId: string;
  role: TenantRole;
  isActive: boolean;
  joinedAt: string;
  email: string | null;
  name: string | null;
};

export type TeamInvitation = {
  id: string;
  email: string;
  role: InvitableRole;
  expiresAt: string;
  createdAt: string;
  isExpired: boolean;
};

function displayName(metadata: Record<string, unknown> | undefined) {
  const name = metadata?.full_name ?? metadata?.name;
  return typeof name === "string" && name.trim() ? name.trim() : null;
}

/** Members (with email and name from auth) and open invitations. Callers must have checked tenant membership. */
export async function listTeam(tenantId: string) {
  const admin = createSupabaseAdminClient();
  const [membershipsResult, invitationsResult] = await Promise.all([
    admin
      .from("tenant_memberships")
      .select("id, user_id, role, is_active, created_at")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: true }),
    admin
      .from("tenant_invitations")
      .select("id, email, role, expires_at, created_at, accepted_at, revoked_at")
      .eq("tenant_id", tenantId)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .order("created_at", { ascending: false }),
  ]);
  if (membershipsResult.error) throw membershipsResult.error;
  if (invitationsResult.error) throw invitationsResult.error;

  // shortcut: one auth lookup per member, fine for small teams; batch via a view if teams grow past ~50.
  const members: TeamMember[] = await Promise.all(
    (membershipsResult.data ?? []).map(async (row) => {
      const { data } = await admin.auth.admin.getUserById(row.user_id);
      return {
        membershipId: row.id,
        userId: row.user_id,
        role: row.role as TenantRole,
        isActive: row.is_active,
        joinedAt: row.created_at,
        email: data.user?.email ?? null,
        name: displayName(data.user?.user_metadata),
      };
    }),
  );

  const invitations: TeamInvitation[] = (invitationsResult.data ?? []).map((row) => ({
    id: row.id,
    email: row.email,
    role: row.role as InvitableRole,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    isExpired: getInvitationState(row) === "expired",
  }));

  return { members, invitations };
}

export type InvitationLookup = {
  id: string;
  tenantId: string;
  tenantName: string;
  email: string;
  role: InvitableRole;
  locale: string;
  state: ReturnType<typeof getInvitationState>;
};

/** Finds an invitation by the raw link token. Returns null for unknown tokens. */
export async function getInvitationByToken(token: string): Promise<InvitationLookup | null> {
  if (!token || token.length > 128) return null;
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("tenant_invitations")
    .select("id, tenant_id, email, role, locale, expires_at, accepted_at, revoked_at, tenant:tenants(name)")
    .eq("token_hash", hashInvitationToken(token))
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const tenant = Array.isArray(data.tenant) ? data.tenant[0] : data.tenant;
  return {
    id: data.id,
    tenantId: data.tenant_id,
    tenantName: (tenant as { name?: string } | null)?.name ?? "",
    email: data.email,
    role: data.role as InvitableRole,
    locale: data.locale,
    state: getInvitationState(data),
  };
}
