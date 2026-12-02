import { cache } from "react";

import { getBusinessTemplate } from "@/features/business-templates/business-template-registry";
import {
  getBusinessBehaviorModule,
  resolveBusinessBehaviorModules,
} from "@/features/business-behaviors/registry";
import type { BusinessBehaviorModule } from "@/features/business-behaviors/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SupabaseLike = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type BehaviorSettingsClient = Pick<SupabaseLike, "from">;

export type TenantBusinessBehaviorRecord = {
  id: string;
  tenant_id: string;
  behavior_key: string;
  is_enabled: boolean;
  config: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type TenantBusinessBehaviorModule = {
  module: BusinessBehaviorModule;
  setting: TenantBusinessBehaviorRecord;
};

export type PosBehaviorHooks = {
  beforeAddToCart: string[];
  afterAddToCart: string[];
  beforePayment: string[];
  enabledBehaviorKeys: string[];
};

export function getRecommendedBehaviorKeysForTemplate(
  templateKey: string,
): string[] {
  const template = getBusinessTemplate(templateKey);
  if (!template) return [];

  const keys =
    template.recommendedBehaviorModules?.length
      ? template.recommendedBehaviorModules
      : resolveBusinessBehaviorModules(
          template.industryFeatures.map((feature) =>
            feature.replaceAll("_", "-"),
          ),
        ).map((module) => module.key);

  return [
    ...new Set(keys.filter((key) => Boolean(getBusinessBehaviorModule(key)))),
  ];
}

export function buildMissingTenantBehaviorRows(params: {
  tenantId: string;
  behaviorKeys: string[];
  existingBehaviorKeys: string[];
}) {
  const existing = new Set(params.existingBehaviorKeys);
  return [...new Set(params.behaviorKeys)]
    .filter((key) => getBusinessBehaviorModule(key))
    .filter((key) => !existing.has(key))
    .map((behaviorKey) => ({
      tenant_id: params.tenantId,
      behavior_key: behaviorKey,
      is_enabled: true,
      config: {},
    }));
}

export async function enableRecommendedBusinessBehaviorsForTemplate(params: {
  tenantId: string;
  templateKey: string;
  client?: BehaviorSettingsClient;
}) {
  const client = params.client ?? (await createSupabaseServerClient());
  const behaviorKeys = getRecommendedBehaviorKeysForTemplate(params.templateKey);

  if (!behaviorKeys.length) {
    return { created: 0, skipped: 0, behaviorKeys };
  }

  const { data: existingRows, error: existingError } = await client
    .from("tenant_business_behaviors")
    .select("behavior_key")
    .eq("tenant_id", params.tenantId)
    .in("behavior_key", behaviorKeys);

  if (existingError) throw existingError;

  const existingBehaviorKeys = (existingRows ?? []).map(
    (row) => row.behavior_key as string,
  );
  const rows = buildMissingTenantBehaviorRows({
    tenantId: params.tenantId,
    behaviorKeys,
    existingBehaviorKeys,
  });

  if (rows.length) {
    const { error: insertError } = await client
      .from("tenant_business_behaviors")
      .insert(rows);
    if (insertError) throw insertError;
  }

  return {
    created: rows.length,
    skipped: behaviorKeys.length - rows.length,
    behaviorKeys,
  };
}

export async function listTenantBusinessBehaviorSettings(
  tenantId: string,
): Promise<TenantBusinessBehaviorRecord[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("tenant_business_behaviors")
    .select(
      "id, tenant_id, behavior_key, is_enabled, config, created_at, updated_at",
    )
    .eq("tenant_id", tenantId)
    .order("behavior_key");

  if (error) throw error;
  return (data ?? []) as TenantBusinessBehaviorRecord[];
}

export const getEnabledBusinessBehaviors = cache(async function getEnabledBusinessBehaviors(
  tenantId: string,
): Promise<TenantBusinessBehaviorModule[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("tenant_business_behaviors")
    .select(
      "id, tenant_id, behavior_key, is_enabled, config, created_at, updated_at",
    )
    .eq("tenant_id", tenantId)
    .eq("is_enabled", true)
    .order("behavior_key");

  if (error) throw error;

  return ((data ?? []) as TenantBusinessBehaviorRecord[]).flatMap((setting) => {
    const behaviorModule = getBusinessBehaviorModule(setting.behavior_key);
    return behaviorModule ? [{ module: behaviorModule, setting }] : [];
  });
});

export async function getPosBehaviorHooks(
  tenantId: string,
): Promise<PosBehaviorHooks> {
  const enabledModules = await getEnabledBusinessBehaviors(tenantId);

  return enabledModules.reduce<PosBehaviorHooks>(
    (hooks, entry) => ({
      enabledBehaviorKeys: [
        ...hooks.enabledBehaviorKeys,
        entry.module.key,
      ],
      beforeAddToCart: [
        ...hooks.beforeAddToCart,
        ...(entry.module.posHooks?.beforeAddToCart ?? []),
      ],
      afterAddToCart: [
        ...hooks.afterAddToCart,
        ...(entry.module.posHooks?.afterAddToCart ?? []),
      ],
      beforePayment: [
        ...hooks.beforePayment,
        ...(entry.module.posHooks?.beforePayment ?? []),
      ],
    }),
    {
      beforeAddToCart: [],
      afterAddToCart: [],
      beforePayment: [],
      enabledBehaviorKeys: [],
    },
  );
}
