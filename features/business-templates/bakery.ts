import { createSimpleIndustryTemplate, label } from "@/features/business-templates/template-helpers";

export const bakeryTemplate = createSimpleIndustryTemplate({
  key: "bakery",
  name: label("Bakery", "Baeckerei", "Boulangerie"),
  description: label("Bread, pastry, cafe counter, and daily fresh workflows.", "Brot, Gebaeck, Cafe-Theke und Tagesfrische.", "Pain, patisserie, comptoir cafe et produits frais."),
  icon: "croissant",
  primaryColor: "#92400e",
  secondaryColor: "#f59e0b",
  categories: [
    ["BAK_BREAD", label("Bread", "Brot", "Pain"), "#92400e", "croissant"],
    ["BAK_PASTRY", label("Pastry", "Gebaeck", "Patisserie"), "#b45309", "cake-slice"],
    ["BAK_CAKES", label("Cakes", "Kuchen", "Gateaux"), "#db2777", "cake"],
    ["BAK_COFFEE", label("Coffee", "Kaffee", "Cafe"), "#78350f", "coffee"],
    ["BAK_SANDWICHES", label("Sandwiches", "Sandwiches", "Sandwichs"), "#c2410c", "sandwich"],
  ],
  groupNames: ["Fresh Today", "Cafe Favorites", "Daily Specials", "Fast Moving"],
  features: ["daily_specials", "barcode", "weighted_items"],
  recommendedBehaviorModules: ["weighted-items", "expiry-batch", "loyalty"],
  workflow: { mode: "scan", steps: ["Select", "Scan", "Pay", "Receipt"], posBehavior: { stayInScanMode: true } },
  reports: [{ key: "daily_fresh", label: label("Daily fresh", "Tagesfrisch", "Frais du jour") }],
  supports: { supportsBarcode: true, supportsScale: true, supportsExpiryTracking: true },
});
