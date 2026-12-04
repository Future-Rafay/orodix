"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getBusinessBehaviorModule } from "@/features/business-behaviors/registry";
import { managerRoles, requireTenantRole } from "@/features/_shared/server/tenant-access";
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

  try {
    await requireTenantRole(parsed.data.tenantId, managerRoles);
  } catch {
    return { status: "error" as const, message: "Forbidden" };
  }

  const supabase = await createSupabaseServerClient();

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
