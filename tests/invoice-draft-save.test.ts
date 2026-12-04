import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

// The save must be one database transaction: header and lines together, only while still a draft.
describe("saving a draft invoice", () => {
  const action = readFileSync("features/invoices/actions/invoice-actions.ts", "utf8");
  const sql = readFileSync("sql/045_save_invoice_draft.sql", "utf8");

  it("saves and duplicates through save_invoice_draft instead of separate header and line writes", () => {
    expect(action.match(/rpc\("save_invoice_draft"/g)).toHaveLength(2);
    expect(action).not.toMatch(/from\("invoice_lines"\)\s*\.(insert|delete)/);
    expect(action).not.toMatch(/from\("invoices"\)\s*\.(insert|update)\(/);
  });

  it("locks the invoice, refuses non-drafts and checks the actor's role", () => {
    expect(sql).toContain("for update");
    expect(sql).toContain("raise exception 'issued-readonly'");
    expect(sql).toContain("actor_has_tenant_role(p_tenant_id, p_actor_id, array['owner', 'admin', 'manager']");
    expect(sql).toMatch(/revoke execute on function public\.save_invoice_draft\([^)]*\) from public, anon, authenticated/);
  });
});
