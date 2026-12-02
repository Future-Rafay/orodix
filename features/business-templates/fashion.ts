import { createSimpleIndustryTemplate, label } from "@/features/business-templates/template-helpers";

export const fashionTemplate = createSimpleIndustryTemplate({
  key: "fashion",
  name: label("Fashion", "Mode", "Mode"),
  description: label("Size, color, returns, and premium retail workflows.", "Groessen, Farben, Retouren und Premium-Retail.", "Tailles, couleurs, retours et vente premium."),
  icon: "shirt",
  primaryColor: "#111827",
  secondaryColor: "#d946ef",
  categories: [
    ["FASH_WOMEN", label("Women", "Damen", "Femmes"), "#111827", "shirt"],
    ["FASH_MEN", label("Men", "Herren", "Hommes"), "#374151", "shirt"],
    ["FASH_KIDS", label("Kids", "Kinder", "Enfants"), "#7c3aed", "smile"],
    ["FASH_SHOES", label("Shoes", "Schuhe", "Chaussures"), "#be123c", "footprints"],
    ["FASH_ACCESSORIES", label("Accessories", "Accessoires", "Accessoires"), "#c026d3", "gem"],
  ],
  groupNames: ["New Arrivals", "Fast Moving", "Returns Watch", "Seasonal"],
  features: ["variants", "size", "color", "returns"],
  workflow: { mode: "variant", steps: ["Select", "Variant", "Pay", "Return"], posBehavior: { promptVariant: true } },
  reports: [
    { key: "size_sales", label: label("Size sales", "Groessenverkaeufe", "Ventes par taille") },
    { key: "color_sales", label: label("Color sales", "Farbverkaeufe", "Ventes par couleur") },
    { key: "returns", label: label("Returns", "Retouren", "Retours") },
  ],
  supports: { supportsVariants: true, supportsReturns: true },
});
