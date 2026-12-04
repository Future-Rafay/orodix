import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export type TenantRole = "owner" | "admin" | "manager" | "staff";

export const managerRoles: TenantRole[] = ["owner", "admin", "manager"];
export const memberRoles: TenantRole[] = ["owner", "admin", "manager", "staff"];

/**
 * Throws "forbidden" unless the signed-in user belongs to `tenantId` with one of `roles`.
 * Call it first in any server action that writes with the admin client, which bypasses RLS:
 * a tenantId from form data is otherwise trusted blindly.
 */
export async function requireTenantRole(tenantId: string, roles: TenantRole[] = memberRoles) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !tenantId) throw new Error("forbidden");

  const { data, error } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("is_active", true)
    .eq("tenant_id", tenantId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data || !roles.includes(data.role as TenantRole)) throw new Error("forbidden");

  return { userId: user.id, role: data.role as TenantRole, user };
}
