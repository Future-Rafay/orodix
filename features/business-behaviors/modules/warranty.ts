import {
  behaviorLabel,
  type BusinessBehaviorModule,
} from "@/features/business-behaviors/types";

export const warrantyBehaviorModule = {
  key: "warranty",
  labels: behaviorLabel("Warranty", "Garantie", "Garantie"),
  descriptions: behaviorLabel(
    "Captures warranty period, registration data, and future claim reporting for eligible products.",
    "Erfasst Garantiedauer, Registrierungsdaten und kuenftige Schadensfallberichte fuer passende Produkte.",
    "Capture la duree de garantie, les donnees d'enregistrement et les futurs rapports de reclamation.",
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
        label: behaviorLabel("Default months", "Standardmonate", "Mois par defaut"),
        fieldType: "number",
        defaultValue: 24,
      },
    ],
  },
} satisfies BusinessBehaviorModule;
