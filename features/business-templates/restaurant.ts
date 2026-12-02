import { restaurantTemplate as posRestaurantTemplate } from "@/features/pos/templates/business-templates";
import { createBusinessTemplate, label } from "@/features/business-templates/template-helpers";

export const restaurantTemplate = createBusinessTemplate({
  ...posRestaurantTemplate,
  key: "restaurant-cafe",
  groups: posRestaurantTemplate.productGroups,
  icon: "utensils",
  primaryColor: "#991b1b",
  secondaryColor: "#f59e0b",
  theme: {
    primaryColor: "#991b1b",
    secondaryColor: "#f59e0b",
    accentColor: "#7c2d12",
    tilePalette: ["#991b1b", "#7c2d12", "#b45309", "#0ea5e9"],
  },
  supports: {
    supportsRestaurantTables: true,
    supportsKitchen: true,
    supportsVariants: true,
    supportsReservations: true,
  },
  industryFeatures: ["tables", "kitchen", "daily_specials", "combos"],
  recommendedBehaviorModules: ["kitchen", "modifiers", "loyalty"],
  workflow: {
    mode: "restaurant",
    steps: ["Table", "Order", "Kitchen", "Bill", "Payment"],
    posBehavior: { stayInCategoryMode: true, promptTable: true },
  },
  reports: [
    { key: "top_dishes", label: label("Top dishes", "Top-Gerichte", "Plats populaires") },
    { key: "table_turnover", label: label("Table turnover", "Tischumschlag", "Rotation des tables") },
    { key: "daily_specials", label: label("Daily specials", "Tagesangebote", "Suggestions du jour") },
    { key: "kitchen", label: label("Kitchen", "Kueche", "Cuisine") },
  ],
  permissions: {
    managerActions: ["open_drawer", "reprint_receipt", "close_register", "manage_tables"],
    cashierActions: ["sell", "hold_sale", "select_table"],
  },
});
