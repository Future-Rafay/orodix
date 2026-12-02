"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getBusinessBehaviorModule } from "@/features/business-behaviors/registry";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const updateBehaviorSchema = z.object({
  tenantId: z.string().uuid(),
  behaviorKey: z.string().min(1),
  isEnabled: z.boolean(),
  locale: z.enum(["en", "de", "fr"]).default("en"),
});

export async function updateTenantBusinessBehaviorAction(input: {
  tenantId: string;
  behaviorKey: string;
  isEnabled: boolean;
  locale: Locale;
}) {
  const parsed = updateBehaviorSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error" as const, message: "Validation failed." };
  }

  if (!getBusinessBehaviorModule(parsed.data.behaviorKey)) {
    return { status: "error" as const, message: "Unknown behavior module." };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return { status: "error" as const, message: "Authentication required." };
  }

  const { data: membership, error: membershipError } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("is_active", true)
    .eq("tenant_id", parsed.data.tenantId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError) {
    return { status: "error" as const, message: membershipError.message };
  }
  if (!membership || !["owner", "admin", "manager"].includes(String(membership.role))) {
    return { status: "error" as const, message: "Forbidden" };
  }

  const { error } = await supabase.from("tenant_business_behaviors").upsert(
    {
      tenant_id: parsed.data.tenantId,
      behavior_key: parsed.data.behaviorKey,
      is_enabled: parsed.data.isEnabled,
      config: {},
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id,behavior_key" },
  );

  if (error) {
    return { status: "error" as const, message: error.message };
  }

  revalidatePath(
    buildLocalePath(parsed.data.locale, "/settings/business-behaviors"),
  );
  return { status: "success" as const };
}
