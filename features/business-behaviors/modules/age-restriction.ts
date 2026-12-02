import {
  behaviorLabel,
  type BusinessBehaviorModule,
} from "@/features/business-behaviors/types";

export const ageRestrictionBehaviorModule = {
  key: "age-restriction",
  labels: behaviorLabel("Age Restriction", "Altersbeschraenkung", "Restriction d'age"),
  descriptions: behaviorLabel(
    "Prompts age checks and manager override workflows for restricted products.",
    "Fragt Alterspruefungen und Managerfreigaben fuer beschraenkte Produkte ab.",
    "Demande controle d'age et validation responsable pour les produits restreints.",
  ),
  supportedIndustries: ["grocery-supermarket", "convenience-store", "pharmacy", "restaurant-cafe"],
  itemBehaviorFields: [
    {
      key: "age_check_required",
      label: behaviorLabel("Age check required", "Alterspruefung erforderlich", "Controle d'age requis"),
      fieldType: "boolean",
    },
    {
      key: "minimum_age",
      label: behaviorLabel("Minimum age", "Mindestalter", "Age minimum"),
      fieldType: "number",
    },
    {
      key: "restricted_sale_reason",
      label: behaviorLabel("Restriction reason", "Beschraenkungsgrund", "Motif de restriction"),
      fieldType: "text",
    },
  ],
  posHooks: {
    beforeAddToCart: ["prompt_age_verification"],
    beforePayment: ["validate_restricted_items_checked"],
  },
  reportKeys: ["age_restricted_sales", "age_override_log"],
  configSchema: {
    version: 1,
    fields: [
      {
        key: "managerOverrideRequired",
        label: behaviorLabel("Manager override", "Managerfreigabe", "Validation responsable"),
        fieldType: "boolean",
        defaultValue: false,
      },
    ],
  },
} satisfies BusinessBehaviorModule;
