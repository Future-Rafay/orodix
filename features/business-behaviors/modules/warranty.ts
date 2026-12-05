import {
  behaviorLabel,
  type BusinessBehaviorModule,
} from "@/features/business-behaviors/types";

export const warrantyBehaviorModule = {
  key: "warranty",
  labels: behaviorLabel("Warranty", "Garantie", "Garantie"),
  descriptions: behaviorLabel(
    "Captures warranty period, registration data, and future claim reporting for eligible products.",
    "Erfasst Garantiedauer, Registrierungsdaten und künftige Schadensfallberichte für passende Produkte.",
    "Capture la durée de garantie, les données d'enregistrement et les futurs rapports de réclamation.",
  ),
  supportedIndustries: ["electronics", "mobile-shop", "hardware", "pet-shop"],
  itemBehaviorFields: [
    {
      key: "warranty_months",
      label: behaviorLabel("Warranty months", "Garantiemonate", "Mois de garantie"),
      fieldType: "number",
    },
    {
      key: "warranty_registration_required",
      label: behaviorLabel("Registration required", "Registrierung erforderlich", "Enregistrement requis"),
      fieldType: "boolean",
    },
  ],
  posHooks: {
    afterAddToCart: ["attach_warranty_terms"],
    beforePayment: ["collect_warranty_registration"],
  },
  reportKeys: ["warranty_sales", "warranty_registrations", "warranty_claims"],
  configSchema: {
    version: 1,
    fields: [
      {
        key: "defaultWarrantyMonths",
        label: behaviorLabel("Default months", "Standardmonate", "Mois par défaut"),
        fieldType: "number",
        defaultValue: 24,
      },
    ],
  },
} satisfies BusinessBehaviorModule;
