import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { assignableRoles, canManageMember, getInvitationState, normalizeEmail } from "@/features/team/roles";
import { createInvitationToken, hashInvitationToken } from "@/features/team/server/tokens";

describe("team roles", () => {
  it("owners hand out admin and below, admins only manager and staff, others nothing", () => {
    expect(assignableRoles("owner")).toEqual(["admin", "manager", "staff"]);
    expect(assignableRoles("admin")).toEqual(["manager", "staff"]);
    expect(assignableRoles("manager")).toEqual([]);
    expect(assignableRoles("staff")).toEqual([]);
  });

  it("nobody manages an owner, and admins cannot manage other admins", () => {
    expect(canManageMember("owner", "owner")).toBe(false);
    expect(canManageMember("owner", "admin")).toBe(true);
    expect(canManageMember("admin", "admin")).toBe(false);
    expect(canManageMember("admin", "staff")).toBe(true);
    expect(canManageMember("manager", "staff")).toBe(false);
  });

  it("normalizes emails for comparison", () => {
    expect(normalizeEmail("  Anna.Muster@Example.CH ")).toBe("anna.muster@example.ch");
  });
});

describe("invitation state", () => {
  const now = new Date("2026-12-06T12:00:00Z");
  const base = { accepted_at: null, revoked_at: null, expires_at: "2026-12-10T00:00:00Z" };

  it("is pending until it expires, then expired", () => {
    expect(getInvitationState(base, now)).toBe("pending");
    expect(getInvitationState({ ...base, expires_at: "2026-12-06T12:00:00Z" }, now)).toBe("expired");
  });

  it("accepted and revoked win over expiry", () => {
    expect(getInvitationState({ ...base, accepted_at: "2026-12-05T00:00:00Z", expires_at: "2026-12-01T00:00:00Z" }, now)).toBe("accepted");
    expect(getInvitationState({ ...base, revoked_at: "2026-12-05T00:00:00Z" }, now)).toBe("revoked");
  });
});

describe("invitation tokens", () => {
  it("stores only a hash that matches the sent token", () => {
    const { token, tokenHash } = createInvitationToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(tokenHash).toBe(hashInvitationToken(token));
    expect(tokenHash).not.toContain(token);
    expect(createInvitationToken().token).not.toBe(token);
  });
});
