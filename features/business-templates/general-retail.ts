import { createSimpleIndustryTemplate, label } from "@/features/business-templates/template-helpers";

export const generalRetailTemplate = createSimpleIndustryTemplate({
  key: "general-retail",
  name: label("General Retail", "Allgemeiner Retail", "Retail general"),
  description: label("Broad starter setup for shops that need flexible categories.", "Breites Starter-Setup fuer flexible Shops.", "Configuration large pour magasins flexibles."),
  icon: "store",
  primaryColor: "#2563eb",
  secondaryColor: "#14b8a6",
  categories: [
    ["GEN_NEW", label("New Arrivals", "Neuheiten", "Nouveautes"), "#2563eb", "sparkles"],
    ["GEN_FAST", label("Fast Moving", "Schnelldreher", "Meilleures ventes"), "#0f766e", "zap"],
    ["GEN_SEASONAL", label("Seasonal", "Saisonal", "Saisonnier"), "#f97316", "sun"],
    ["GEN_CLEARANCE", label("Clearance", "Ausverkauf", "Liquidation"), "#dc2626", "badge-percent"],
  ],
  groupNames: ["Fast Moving", "Seasonal", "Clearance"],
  features: ["barcode", "returns", "stock_tracking"],
  workflow: { mode: "standard", steps: ["Select", "Cart", "Pay", "Receipt"], posBehavior: {} },
  reports: [{ key: "category_sales", label: label("Category sales", "Kategorieverkaeufe", "Ventes par categorie") }],
});
