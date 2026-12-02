import {
  behaviorLabel,
  type BusinessBehaviorModule,
} from "@/features/business-behaviors/types";

export const weightedItemsBehaviorModule = {
  key: "weighted-items",
  labels: behaviorLabel("Weighted Items", "Wiegeartikel", "Articles peses"),
  descriptions: behaviorLabel(
    "Prompts for weight or quantity and prepares barcode scale integration for sold-by-weight products.",
    "Fragt Gewicht oder Menge ab und bereitet Waagen-Barcode-Integration fuer Wiegeware vor.",
    "Demande le poids ou la quantite et prepare l'integration balance pour les articles au poids.",
  ),
  supportedIndustries: ["grocery-supermarket", "convenience-store", "bakery", "hardware"],
  itemBehaviorFields: [
    {
      key: "requires_weight_prompt",
      label: behaviorLabel("Prompt weight", "Gewicht abfragen", "Demander le poids"),
      fieldType: "boolean",
    },
    {
      key: "scale_plu",
      label: behaviorLabel("Scale PLU", "Waagen-PLU", "PLU balance"),
      fieldType: "text",
    },
    {
      key: "tare_weight",
      label: behaviorLabel("Tare weight", "Tara-Gewicht", "Poids tare"),
      fieldType: "number",
    },
  ],
  posHooks: {
    beforeAddToCart: ["prompt_weight_or_quantity", "parse_scale_barcode"],
    afterAddToCart: ["snapshot_weight_quantity"],
  },
  reportKeys: ["weighted_item_sales", "scale_sales"],
  configSchema: {
    version: 1,
    fields: [
      {
        key: "defaultWeightUnit",
        label: behaviorLabel("Default weight unit", "Standard-Gewichtseinheit", "Unite de poids par defaut"),
        fieldType: "select",
        defaultValue: "kg",
        options: [
          { value: "kg", label: behaviorLabel("Kilogram", "Kilogramm", "Kilogramme") },
          { value: "g", label: behaviorLabel("Gram", "Gramm", "Gramme") },
        ],
      },
    ],
  },
} satisfies BusinessBehaviorModule;
