import type { TenantRole } from "@/features/_shared/server/tenant-access";

export const invitableRoles = ["admin", "manager", "staff"] as const;
export type InvitableRole = (typeof invitableRoles)[number];

export const INVITATION_TTL_DAYS = 7;

/** Roles the actor may hand out: owners up to admin, admins up to manager. Managers and staff manage nobody. */
export function assignableRoles(actorRole: TenantRole): InvitableRole[] {
  if (actorRole === "owner") return ["admin", "manager", "staff"];
  if (actorRole === "admin") return ["manager", "staff"];
  return [];
}

/** Whether the actor may change or deactivate a member who currently has `targetRole`. Owners are never managed here. */
export function canManageMember(actorRole: TenantRole, targetRole: TenantRole) {
  return targetRole !== "owner" && assignableRoles(actorRole).includes(targetRole as InvitableRole);
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export type InvitationState = "pending" | "accepted" | "revoked" | "expired";

export function getInvitationState(
  invitation: { accepted_at: string | null; revoked_at: string | null; expires_at: string },
  now = new Date(),
): InvitationState {
  if (invitation.accepted_at) return "accepted";
  if (invitation.revoked_at) return "revoked";
  return new Date(invitation.expires_at).getTime() <= now.getTime() ? "expired" : "pending";
}
