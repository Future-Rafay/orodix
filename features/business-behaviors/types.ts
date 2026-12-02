import type { PosDashboardTileLabel } from "@/features/pos/types";

export type BusinessBehaviorHook =
  | "beforeAddToCart"
  | "afterAddToCart"
  | "beforePayment";

export type BusinessBehaviorField = {
  key: string;
  label: PosDashboardTileLabel;
  fieldType:
    | "boolean"
    | "number"
    | "text"
    | "select"
    | "json"
    | "date"
    | "duration";
  required?: boolean;
  description?: PosDashboardTileLabel;
  options?: Array<{
    value: string;
    label: PosDashboardTileLabel;
  }>;
};

export type BusinessBehaviorConfigField = {
  key: string;
  label: PosDashboardTileLabel;
  fieldType: BusinessBehaviorField["fieldType"];
  defaultValue?: unknown;
  required?: boolean;
  options?: BusinessBehaviorField["options"];
};

export type BusinessBehaviorConfigSchema = {
  version: 1;
  fields: BusinessBehaviorConfigField[];
};

export type BusinessBehaviorModule = {
  key: string;
  labels: {
    en: string;
    de?: string;
    fr?: string;
  };
  descriptions: {
    en: string;
    de?: string;
    fr?: string;
  };
  supportedIndustries: string[];
  configSchema?: unknown;
  itemBehaviorFields?: BusinessBehaviorField[];
  posHooks?: {
    beforeAddToCart?: string[];
    afterAddToCart?: string[];
    beforePayment?: string[];
  };
  reportKeys?: string[];
};

export function behaviorLabel(
  en: string,
  de: string,
  fr: string,
): PosDashboardTileLabel {
  return { en, de, fr };
}
