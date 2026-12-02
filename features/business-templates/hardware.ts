import { createSimpleIndustryTemplate, label } from "@/features/business-templates/template-helpers";

export const hardwareTemplate = createSimpleIndustryTemplate({
  key: "hardware",
  name: label("Hardware", "Baumarkt", "Quincaillerie"),
  description: label("Tools, materials, barcode sales, and stock-heavy retail.", "Werkzeuge, Material, Barcode-Verkauf und bestandsstarker Retail.", "Outils, materiaux, codes-barres et stock dense."),
  icon: "hammer",
  primaryColor: "#ea580c",
  secondaryColor: "#64748b",
  categories: [
    ["HARD_TOOLS", label("Tools", "Werkzeuge", "Outils"), "#ea580c", "hammer"],
    ["HARD_FASTENERS", label("Fasteners", "Befestigung", "Fixations"), "#64748b", "nut"],
    ["HARD_PAINT", label("Paint", "Farbe", "Peinture"), "#2563eb", "paint-bucket"],
    ["HARD_GARDEN", label("Garden", "Garten", "Jardin"), "#16a34a", "leaf"],
  ],
  groupNames: ["Fast Moving", "Heavy Stock", "Seasonal"],
  features: ["barcode", "stock_tracking", "returns"],
  workflow: { mode: "scan", steps: ["Scan", "Cart", "Pay", "Receipt"], posBehavior: { stayInScanMode: true } },
  reports: [{ key: "stock_turnover", label: label("Stock turnover", "Lagerumschlag", "Rotation stock") }],
  supports: { supportsBarcode: true, supportsStockTracking: true },
});
