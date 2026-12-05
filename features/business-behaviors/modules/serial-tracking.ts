import {
  behaviorLabel,
  type BusinessBehaviorModule,
} from "@/features/business-behaviors/types";

export const serialTrackingBehaviorModule = {
  key: "serial-tracking",
  labels: behaviorLabel("Serial / IMEI Tracking", "Seriennummer / IMEI", "Numéro de série / IMEI"),
  descriptions: behaviorLabel(
    "Captures serial numbers, IMEI values, and device identifiers before checkout.",
    "Erfasst Seriennummern, IMEI-Werte und Gerätekennungen vor dem Checkout.",
    "Capture les numéros de série, IMEI et identifiants d'appareil avant paiement.",
  ),
  supportedIndustries: ["electronics", "mobile-shop", "hardware", "warehouse"],
  itemBehaviorFields: [
    {
      key: "requires_serial_number",
      label: behaviorLabel("Require serial", "Seriennummer erforderlich", "Numéro de série requis"),
      fieldType: "boolean",
    },
    {
      key: "requires_imei",
      label: behaviorLabel("Require IMEI", "IMEI erforderlich", "IMEI requis"),
      fieldType: "boolean",
    },
    {
      key: "serial_policy",
      label: behaviorLabel("Serial policy", "Seriennummernregel", "Règle de série"),
      fieldType: "select",
      options: [
        { value: "one_per_unit", label: behaviorLabel("One per unit", "Eine pro Einheit", "Un par unité") },
        { value: "optional", label: behaviorLabel("Optional", "Optional", "Optionnel") },
      ],
    },
  ],
  posHooks: {
    beforeAddToCart: ["prompt_serial_or_imei"],
    beforePayment: ["validate_required_serials"],
  },
  reportKeys: ["serial_sales", "imei_sales", "device_traceability"],
  configSchema: {
    version: 1,
    fields: [
      {
        key: "validateImeiChecksum",
        label: behaviorLabel("Validate IMEI checksum", "IMEI-Prüfziffer prüfen", "Valider la clé IMEI"),
        fieldType: "boolean",
        defaultValue: true,
      },
    ],
  },
} satisfies BusinessBehaviorModule;
