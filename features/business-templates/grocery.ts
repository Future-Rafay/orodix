import { groceryTemplate as posGroceryTemplate } from "@/features/pos/templates/business-templates";
import { createBusinessTemplate, label } from "@/features/business-templates/template-helpers";

export const groceryTemplate = createBusinessTemplate({
  ...posGroceryTemplate,
  key: "grocery-supermarket",
  groups: posGroceryTemplate.productGroups,
  icon: "shopping-basket",
  primaryColor: "#15803d",
  secondaryColor: "#f97316",
  theme: {
    primaryColor: "#15803d",
    secondaryColor: "#f97316",
    accentColor: "#0ea5e9",
    tilePalette: ["#15803d", "#ef4444", "#2563eb", "#f97316"],
  },
  supports: {
    supportsBarcode: true,
    supportsScale: true,
    supportsStockTracking: true,
  },
  industryFeatures: ["barcode", "weighted_items", "fast_scan", "fast_moving"],
  recommendedBehaviorModules: ["weighted-items", "expiry-batch", "loyalty", "age-restriction"],
  workflow: {
    mode: "scan",
    steps: ["Scan", "Cart", "Pay", "Receipt"],
    posBehavior: { stayInScanMode: true },
  },
  reports: [
    { key: "fast_movers", label: label("Fast movers", "Schnelldreher", "Meilleures ventes") },
    { key: "department_sales", label: label("Department sales", "Abteilungsverkaeufe", "Ventes par rayon") },
    { key: "waste", label: label("Waste", "Schwund", "Pertes") },
  ],
  permissions: {
    managerActions: ["price_override", "returns", "stock_adjustment"],
    cashierActions: ["scan", "sell", "return"],
  },
});
