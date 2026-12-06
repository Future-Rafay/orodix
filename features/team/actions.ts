"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";

import { buildTeamInviteEmail } from "@/emails/team-invite";
import { logActionError } from "@/features/_shared/server/action-logger";
import { requireTenantRole, type TenantRole } from "@/features/_shared/server/tenant-access";
import type { ActionResult } from "@/features/_shared/types/action-result";
import {
  assignableRoles,
  canManageMember,
  INVITATION_TTL_DAYS,
  normalizeEmail,
  type InvitableRole,
} from "@/features/team/roles";
import {
  inviteMemberSchema,
  inviteSignUpSchema,
  memberRoleSchema,
  type InviteMemberValues,
  type InviteSignUpValues,
} from "@/features/team/schemas";
import { getInvitationByToken, listTeam } from "@/features/team/server/repository";
import { createInvitationToken } from "@/features/team/server/tokens";
import { buildLocalePath } from "@/lib/auth/paths";
import { sendResendEmail } from "@/lib/email/resend-client";
import { getInvoiceEmailEnv, getPublicEnv } from "@/lib/env";
import type { Locale } from "@/lib/i18n";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const managerOfTeam: TenantRole[] = ["owner", "admin"];
const teamPath = (locale: Locale) => buildLocalePath(locale, "/settings/users-roles");

function fail(error: string): ActionResult<never> {
  return { ok: false, error };
}

function errorCode(error: unknown) {
  return error instanceof Error && error.message === "forbidden" ? "forbidden" : "unexpected";
}

function expiresAt() {
  return new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

async function logTeamActivity(params: {
  tenantId: string;
  actorId: string;
  entityType: "tenant_invitation" | "tenant_membership";
  entityId: string;
  actionType: string;
  metadata?: Record<string, unknown>;
}) {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("activity_log").insert({
    tenant_id: params.tenantId,
    entity_type: params.entityType,
    entity_id: params.entityId,
    action_type: params.actionType,
    actor_id: params.actorId,
    metadata: params.metadata ?? {},
  });
  if (error) logActionError({ action: params.actionType, tenantId: params.tenantId, supabaseError: error });
}

/** Saves a fresh token on the invitation and emails the link. Returns false when the email could not be sent. */
async function sendInvitation(params: {
  tenantId: string;
  invitationId: string;
  email: string;
  role: InvitableRole;
  locale: Locale;
  inviterName: string;
}) {
  const admin = createSupabaseAdminClient();
  const { token, tokenHash } = createInvitationToken();
  const { error } = await admin
    .from("tenant_invitations")
    .update({ token_hash: tokenHash, expires_at: expiresAt(), locale: params.locale, updated_at: new Date().toISOString() })
    .eq("id", params.invitationId)
    .eq("tenant_id", params.tenantId);
  if (error) throw error;

  const { data: tenant } = await admin.from("tenants").select("name").eq("id", params.tenantId).maybeSingle();

  try {
    const env = getInvoiceEmailEnv();
    const acceptUrl = `${getPublicEnv().APP_BASE_URL}${buildLocalePath(params.locale, `/invite/${token}`)}`;
    const content = buildTeamInviteEmail({
      locale: params.locale,
      tenantName: tenant?.name ?? "Orodix",
      inviterName: params.inviterName,
      role: params.role,
      acceptUrl,
      ttlDays: INVITATION_TTL_DAYS,
    });
    await sendResendEmail({
      from: `${env.EMAIL_FROM_NAME} <${env.EMAIL_FROM}>`,
      to: [params.email],
      replyTo: [env.EMAIL_REPLY_TO],
      ...content,
    });
    return true;
  } catch (error) {
    logActionError({ action: "sendInvitation", tenantId: params.tenantId, error });
    return false;
  }
}

function inviterName(user: { email?: string; user_metadata?: Record<string, unknown> }) {
  const name = user.user_metadata?.full_name ?? user.user_metadata?.name;
  return typeof name === "string" && name.trim() ? name.trim() : (user.email ?? "Orodix");
}

export async function inviteMemberAction(params: {
  locale: Locale;
  tenantId: string;
  values: InviteMemberValues;
}): Promise<ActionResult<{ emailSent: boolean }>> {
  try {
    const actor = await requireTenantRole(params.tenantId, managerOfTeam);
    const parsed = inviteMemberSchema.safeParse(params.values);
    if (!parsed.success) return fail("validation");
    const email = normalizeEmail(parsed.data.email);
    const role = parsed.data.role;
    if (!assignableRoles(actor.role).includes(role)) return fail("role-not-allowed");

    const { members, invitations } = await listTeam(params.tenantId);
    if (members.some((member) => member.isActive && member.email && normalizeEmail(member.email) === email)) {
      return fail("already-member");
    }

    const admin = createSupabaseAdminClient();
    let invitationId = invitations.find((invitation) => invitation.email === email)?.id;
    if (invitationId) {
      const { error } = await admin
        .from("tenant_invitations")
        .update({ role, invited_by: actor.userId })
        .eq("id", invitationId)
        .eq("tenant_id", params.tenantId);
      if (error) throw error;
    } else {
      // The real token is set by sendInvitation; this placeholder hash is never sent to anyone.
      const { error, data } = await admin
        .from("tenant_invitations")
        .insert({
          tenant_id: params.tenantId,
          email,
          role,
          locale: params.locale,
          token_hash: createInvitationToken().tokenHash,
          invited_by: actor.userId,
          expires_at: expiresAt(),
        })
        .select("id")
        .single();
      if (error) throw error;
      invitationId = data.id as string;
    }

    const emailSent = await sendInvitation({
      tenantId: params.tenantId,
      invitationId,
      email,
      role,
      locale: params.locale,
      inviterName: inviterName(actor.user),
    });
    await logTeamActivity({
      tenantId: params.tenantId,
      actorId: actor.userId,
      entityType: "tenant_invitation",
      entityId: invitationId,
      actionType: "team_member_invited",
      metadata: { email, role, email_sent: emailSent },
    });
    revalidatePath(teamPath(params.locale));
    return { ok: true, data: { emailSent } };
  } catch (error) {
    logActionError({ action: "inviteMemberAction", tenantId: params.tenantId, error });
    return fail(errorCode(error));
  }
}

async function loadOpenInvitation(tenantId: string, invitationId: string) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("tenant_invitations")
    .select("id, email, role, expires_at, accepted_at, revoked_at")
    .eq("id", invitationId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) throw error;
  return data && !data.accepted_at && !data.revoked_at ? data : null;
}

export async function resendInvitationAction(params: {
  locale: Locale;
  tenantId: string;
  invitationId: string;
}): Promise<ActionResult<{ emailSent: boolean }>> {
  try {
    const actor = await requireTenantRole(params.tenantId, managerOfTeam);
    const invitation = await loadOpenInvitation(params.tenantId, params.invitationId);
    if (!invitation) return fail("invitation-not-found");
    if (!assignableRoles(actor.role).includes(invitation.role as InvitableRole)) return fail("role-not-allowed");

    const emailSent = await sendInvitation({
      tenantId: params.tenantId,
      invitationId: invitation.id,
      email: invitation.email,
      role: invitation.role as InvitableRole,
      locale: params.locale,
      inviterName: inviterName(actor.user),
    });
    await logTeamActivity({
      tenantId: params.tenantId,
      actorId: actor.userId,
      entityType: "tenant_invitation",
      entityId: invitation.id,
      actionType: "team_invitation_resent",
      metadata: { email: invitation.email, email_sent: emailSent },
    });
    revalidatePath(teamPath(params.locale));
    return { ok: true, data: { emailSent } };
  } catch (error) {
    logActionError({ action: "resendInvitationAction", tenantId: params.tenantId, error });
    return fail(errorCode(error));
  }
}

export async function revokeInvitationAction(params: {
  locale: Locale;
  tenantId: string;
  invitationId: string;
}): Promise<ActionResult<null>> {
  try {
    const actor = await requireTenantRole(params.tenantId, managerOfTeam);
    const invitation = await loadOpenInvitation(params.tenantId, params.invitationId);
    if (!invitation) return fail("invitation-not-found");
    if (!assignableRoles(actor.role).includes(invitation.role as InvitableRole)) return fail("role-not-allowed");

    const admin = createSupabaseAdminClient();
    const now = new Date().toISOString();
    const { error } = await admin
      .from("tenant_invitations")
      .update({ revoked_at: now, updated_at: now })
      .eq("id", invitation.id)
      .eq("tenant_id", params.tenantId);
    if (error) throw error;

    await logTeamActivity({
      tenantId: params.tenantId,
      actorId: actor.userId,
      entityType: "tenant_invitation",
      entityId: invitation.id,
      actionType: "team_invitation_revoked",
      metadata: { email: invitation.email },
    });
    revalidatePath(teamPath(params.locale));
    return { ok: true, data: null };
  } catch (error) {
    logActionError({ action: "revokeInvitationAction", tenantId: params.tenantId, error });
    return fail(errorCode(error));
  }
}

/** Loads a membership of the tenant that the actor may manage; never the actor's own row or an owner. */
async function loadManageableMembership(tenantId: string, membershipId: string, actor: { userId: string; role: TenantRole }) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("tenant_memberships")
    .select("id, user_id, role, is_active")
    .eq("id", membershipId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return { error: "member-not-found" as const };
  if (data.user_id === actor.userId) return { error: "cannot-change-self" as const };
  if (!canManageMember(actor.role, data.role as TenantRole)) return { error: "role-not-allowed" as const };
  return { membership: data };
}

export async function changeMemberRoleAction(params: {
  locale: Locale;
  tenantId: string;
  membershipId: string;
  role: InvitableRole;
}): Promise<ActionResult<null>> {
  try {
    const actor = await requireTenantRole(params.tenantId, managerOfTeam);
    const role = memberRoleSchema.safeParse(params.role);
    if (!role.success) return fail("validation");
    if (!assignableRoles(actor.role).includes(role.data)) return fail("role-not-allowed");

    const result = await loadManageableMembership(params.tenantId, params.membershipId, actor);
    if (result.error) return fail(result.error);

    const admin = createSupabaseAdminClient();
    const { error } = await admin
      .from("tenant_memberships")
      .update({ role: role.data })
      .eq("id", result.membership.id)
      .eq("tenant_id", params.tenantId);
    if (error) throw error;

    await logTeamActivity({
      tenantId: params.tenantId,
      actorId: actor.userId,
      entityType: "tenant_membership",
      entityId: result.membership.id,
      actionType: "team_member_role_changed",
      metadata: { from: result.membership.role, to: role.data },
    });
    revalidatePath(teamPath(params.locale));
    return { ok: true, data: null };
  } catch (error) {
    logActionError({ action: "changeMemberRoleAction", tenantId: params.tenantId, error });
    return fail(errorCode(error));
  }
}

export async function setMemberActiveAction(params: {
  locale: Locale;
  tenantId: string;
  membershipId: string;
  isActive: boolean;
}): Promise<ActionResult<null>> {
  try {
    const actor = await requireTenantRole(params.tenantId, managerOfTeam);
    const result = await loadManageableMembership(params.tenantId, params.membershipId, actor);
    if (result.error) return fail(result.error);

    const admin = createSupabaseAdminClient();
    const { error } = await admin
      .from("tenant_memberships")
      .update({ is_active: params.isActive === true })
      .eq("id", result.membership.id)
      .eq("tenant_id", params.tenantId);
    if (error) throw error;

    await logTeamActivity({
      tenantId: params.tenantId,
      actorId: actor.userId,
      entityType: "tenant_membership",
      entityId: result.membership.id,
      actionType: params.isActive ? "team_member_reactivated" : "team_member_deactivated",
      metadata: { role: result.membership.role },
    });
    revalidatePath(teamPath(params.locale));
    return { ok: true, data: null };
  } catch (error) {
    logActionError({ action: "setMemberActiveAction", tenantId: params.tenantId, error });
    return fail(errorCode(error));
  }
}

/** Joins the signed-in user to the invitation's tenant. Returns an error code, or null on success. */
async function acceptInvitationForUser(token: string, user: { id: string; email?: string }) {
  const invitation = await getInvitationByToken(token);
  if (!invitation) return "invitation-not-found";
  if (invitation.state !== "pending") return `invitation-${invitation.state}`;
  if (!user.email || normalizeEmail(user.email) !== invitation.email) return "email-mismatch";

  const admin = createSupabaseAdminClient();
  const { data: memberships, error: membershipsError } = await admin
    .from("tenant_memberships")
    .select("id, tenant_id, is_active")
    .eq("user_id", user.id);
  if (membershipsError) throw membershipsError;
  // shortcut: the app shows one workspace per user (first active membership); allow several once a workspace switcher exists.
  if ((memberships ?? []).some((row) => row.is_active && row.tenant_id !== invitation.tenantId)) {
    return "other-workspace";
  }

  // Claim the invitation first so a link can only be used once.
  const now = new Date().toISOString();
  const { data: claimed, error: claimError } = await admin
    .from("tenant_invitations")
    .update({ accepted_at: now, accepted_by: user.id, updated_at: now })
    .eq("id", invitation.id)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", now)
    .select("id");
  if (claimError) throw claimError;
  if (!claimed?.length) return "invitation-expired";

  const existing = (memberships ?? []).find((row) => row.tenant_id === invitation.tenantId);
  const { error: membershipError } = existing
    ? existing.is_active
      ? { error: null }
      : await admin.from("tenant_memberships").update({ is_active: true, role: invitation.role }).eq("id", existing.id)
    : await admin
        .from("tenant_memberships")
        .insert({ tenant_id: invitation.tenantId, user_id: user.id, role: invitation.role, is_active: true });
  if (membershipError) {
    await admin.from("tenant_invitations").update({ accepted_at: null, accepted_by: null }).eq("id", invitation.id);
    throw membershipError;
  }

  await logTeamActivity({
    tenantId: invitation.tenantId,
    actorId: user.id,
    entityType: "tenant_invitation",
    entityId: invitation.id,
    actionType: "team_invitation_accepted",
    metadata: { role: invitation.role },
  });
  return null;
}

export async function acceptInvitationAction(params: { locale: Locale; token: string }): Promise<ActionResult<null>> {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return fail("not-signed-in");

    const errorCodeResult = await acceptInvitationForUser(params.token, user);
    if (errorCodeResult) return fail(errorCodeResult);
  } catch (error) {
    unstable_rethrow(error);
    logActionError({ action: "acceptInvitationAction", error });
    return fail("unexpected");
  }

  revalidatePath(buildLocalePath(params.locale, "/dashboard"));
  redirect(buildLocalePath(params.locale, "/dashboard"));
}

/** Creates an account for the invited email and accepts at once, or after email confirmation. */
export async function signUpForInvitationAction(params: {
  locale: Locale;
  token: string;
  values: InviteSignUpValues;
}): Promise<ActionResult<{ confirmationRequired: boolean }>> {
  try {
    const parsed = inviteSignUpSchema.safeParse(params.values);
    if (!parsed.success) return fail("validation");

    const invitation = await getInvitationByToken(params.token);
    if (!invitation) return fail("invitation-not-found");
    if (invitation.state !== "pending") return fail(`invitation-${invitation.state}`);

    const invitePath = buildLocalePath(params.locale, `/invite/${params.token}`);
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email: invitation.email,
      password: parsed.data.password,
      options: {
        data: { full_name: parsed.data.fullName, preferred_locale: params.locale },
        emailRedirectTo: `${getPublicEnv().APP_BASE_URL}${buildLocalePath(params.locale, "/auth/callback")}?next=${encodeURIComponent(invitePath)}`,
      },
    });
    if (error) {
      return fail(error.message.toLowerCase().includes("already registered") ? "email-in-use" : "signup-failed");
    }
    if (!data.session || !data.user) return { ok: true, data: { confirmationRequired: true } };

    const errorCodeResult = await acceptInvitationForUser(params.token, data.user);
    if (errorCodeResult) return fail(errorCodeResult);
  } catch (error) {
    unstable_rethrow(error);
    logActionError({ action: "signUpForInvitationAction", error });
    return fail("unexpected");
  }

  revalidatePath(buildLocalePath(params.locale, "/dashboard"));
  redirect(buildLocalePath(params.locale, "/dashboard"));
}
