import { ageRestrictionBehaviorModule } from "@/features/business-behaviors/modules/age-restriction";
import { appointmentsBehaviorModule } from "@/features/business-behaviors/modules/appointments";
import { expiryBatchBehaviorModule } from "@/features/business-behaviors/modules/expiry-batch";
import { kitchenBehaviorModule } from "@/features/business-behaviors/modules/kitchen";
import { loyaltyBehaviorModule } from "@/features/business-behaviors/modules/loyalty";
import { modifiersBehaviorModule } from "@/features/business-behaviors/modules/modifiers";
import { serialTrackingBehaviorModule } from "@/features/business-behaviors/modules/serial-tracking";
import { warrantyBehaviorModule } from "@/features/business-behaviors/modules/warranty";
import { weightedItemsBehaviorModule } from "@/features/business-behaviors/modules/weighted-items";
import type { BusinessBehaviorModule } from "@/features/business-behaviors/types";

export const BUSINESS_BEHAVIOR_MODULES = [
  kitchenBehaviorModule,
  modifiersBehaviorModule,
  weightedItemsBehaviorModule,
  serialTrackingBehaviorModule,
  expiryBatchBehaviorModule,
  warrantyBehaviorModule,
  appointmentsBehaviorModule,
  loyaltyBehaviorModule,
  ageRestrictionBehaviorModule,
] as const satisfies readonly BusinessBehaviorModule[];

export type BusinessBehaviorModuleKey =
  (typeof BUSINESS_BEHAVIOR_MODULES)[number]["key"];

export function getBusinessBehaviorModule(
  key: string,
): BusinessBehaviorModule | null {
  return BUSINESS_BEHAVIOR_MODULES.find((module) => module.key === key) ?? null;
}

export function getBusinessBehaviorModulesForIndustry(
  industryKey: string,
): BusinessBehaviorModule[] {
  return BUSINESS_BEHAVIOR_MODULES.filter((module) =>
    module.supportedIndustries.includes(industryKey),
  );
}

export function resolveBusinessBehaviorModules(
  keys: string[],
): BusinessBehaviorModule[] {
  const uniqueKeys = [...new Set(keys)];
  return uniqueKeys.flatMap((key) => {
    const behaviorModule = getBusinessBehaviorModule(key);
    return behaviorModule ? [behaviorModule] : [];
  });
}

export function getBusinessBehaviorModuleMap(): Map<string, BusinessBehaviorModule> {
  return new Map(BUSINESS_BEHAVIOR_MODULES.map((module) => [module.key, module]));
}
