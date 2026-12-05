import {
  behaviorLabel,
  type BusinessBehaviorModule,
} from "@/features/business-behaviors/types";

export const loyaltyBehaviorModule = {
  key: "loyalty",
  labels: behaviorLabel("Loyalty", "Treueprogramm", "Fidélité"),
  descriptions: behaviorLabel(
    "Adds points, member pricing, rewards, and customer retention hooks to checkout.",
    "Fügt Punkte, Mitgliederpreise, Prämien und Kundenbindungs-Hooks zum Checkout hinzu.",
    "Ajoute points, prix membre, récompenses et hooks de fidélisation au paiement.",
  ),
  supportedIndustries: [
    "restaurant-cafe",
    "grocery-supermarket",
    "fashion",
    "beauty",
    "pet-shop",
    "general-retail",
    "convenience-store",
  ],
  itemBehaviorFields: [
    {
      key: "loyalty_points_multiplier",
      label: behaviorLabel("Points multiplier", "Punkte-Multiplikator", "Multiplicateur de points"),
      fieldType: "number",
    },
    {
      key: "loyalty_excluded",
      label: behaviorLabel("Exclude from loyalty", "Von Treueprogramm ausschliessen", "Exclure de la fidélité"),
      fieldType: "boolean",
    },
  ],
  posHooks: {
    afterAddToCart: ["calculate_line_loyalty_points"],
    beforePayment: ["apply_loyalty_redemption"],
  },
  reportKeys: ["loyalty_points", "reward_redemptions", "member_sales"],
  configSchema: {
    version: 1,
    fields: [
      {
        key: "pointsPerCurrencyUnit",
        label: behaviorLabel("Points per currency unit", "Punkte pro Währungseinheit", "Points par unité monétaire"),
        fieldType: "number",
        defaultValue: 1,
      },
    ],
  },
} satisfies BusinessBehaviorModule;
