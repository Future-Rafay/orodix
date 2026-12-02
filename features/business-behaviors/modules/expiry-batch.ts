import {
  behaviorLabel,
  type BusinessBehaviorModule,
} from "@/features/business-behaviors/types";

export const expiryBatchBehaviorModule = {
  key: "expiry-batch",
  labels: behaviorLabel("Batch / Expiry", "Charge / Verfall", "Lot / Expiration"),
  descriptions: behaviorLabel(
    "Tracks batch, lot, and expiry data for regulated or perishable stock.",
    "Verfolgt Chargen-, Los- und Verfallsdaten fuer regulierte oder verderbliche Ware.",
    "Suit les lots et dates d'expiration pour les stocks reglementes ou perissables.",
  ),
  supportedIndustries: ["pharmacy", "grocery-supermarket", "beauty", "pet-shop", "warehouse"],
  itemBehaviorFields: [
    {
      key: "requires_batch_number",
      label: behaviorLabel("Require batch", "Charge erforderlich", "Lot requis"),
      fieldType: "boolean",
    },
    {
      key: "requires_expiry_date",
      label: behaviorLabel("Require expiry date", "Verfallsdatum erforderlich", "Expiration requise"),
      fieldType: "boolean",
    },
    {
      key: "expiry_warning_days",
      label: behaviorLabel("Expiry warning days", "Verfallswarnung Tage", "Jours d'alerte expiration"),
      fieldType: "number",
    },
  ],
  posHooks: {
    beforeAddToCart: ["select_batch_or_lot"],
    beforePayment: ["validate_expiry_not_blocked"],
  },
  reportKeys: ["batch_traceability", "expiry_risk", "expired_stock"],
  configSchema: {
    version: 1,
    fields: [
      {
        key: "blockExpiredSale",
        label: behaviorLabel("Block expired sale", "Abgelaufene Ware blockieren", "Bloquer vente expiree"),
        fieldType: "boolean",
        defaultValue: true,
      },
    ],
  },
} satisfies BusinessBehaviorModule;
