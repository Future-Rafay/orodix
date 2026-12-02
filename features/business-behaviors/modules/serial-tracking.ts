import {
  behaviorLabel,
  type BusinessBehaviorModule,
} from "@/features/business-behaviors/types";

export const serialTrackingBehaviorModule = {
  key: "serial-tracking",
  labels: behaviorLabel("Serial / IMEI Tracking", "Seriennummer / IMEI", "Numero de serie / IMEI"),
  descriptions: behaviorLabel(
    "Captures serial numbers, IMEI values, and device identifiers before checkout.",
    "Erfasst Seriennummern, IMEI-Werte und Geraetekennungen vor dem Checkout.",
    "Capture les numeros de serie, IMEI et identifiants d'appareil avant paiement.",
  ),
  supportedIndustries: ["electronics", "mobile-shop", "hardware", "warehouse"],
  itemBehaviorFields: [
    {
      key: "requires_serial_number",
      label: behaviorLabel("Require serial", "Seriennummer erforderlich", "Numero de serie requis"),
      fieldType: "boolean",
    },
    {
      key: "requires_imei",
      label: behaviorLabel("Require IMEI", "IMEI erforderlich", "IMEI requis"),
      fieldType: "boolean",
    },
    {
      key: "serial_policy",
      label: behaviorLabel("Serial policy", "Seriennummernregel", "Regle de serie"),
      fieldType: "select",
      options: [
        { value: "one_per_unit", label: behaviorLabel("One per unit", "Eine pro Einheit", "Un par unite") },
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
        label: behaviorLabel("Validate IMEI checksum", "IMEI-Pruefziffer pruefen", "Valider la cle IMEI"),
        fieldType: "boolean",
        defaultValue: true,
      },
    ],
  },
} satisfies BusinessBehaviorModule;
