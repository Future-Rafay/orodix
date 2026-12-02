import { createSimpleIndustryTemplate, label } from "@/features/business-templates/template-helpers";

export const petShopTemplate = createSimpleIndustryTemplate({
  key: "pet-shop",
  name: label("Pet Shop", "Tierhandlung", "Animalerie"),
  description: label("Food, accessories, care, and repeat-purchase groups.", "Futter, Zubehoer, Pflege und Wiederkaufgruppen.", "Nourriture, accessoires, soins et achats recurrents."),
  icon: "paw-print",
  primaryColor: "#65a30d",
  secondaryColor: "#f97316",
  categories: [
    ["PET_FOOD", label("Pet Food", "Tiernahrung", "Nourriture animaux"), "#65a30d", "paw-print"],
    ["PET_TOYS", label("Toys", "Spielzeug", "Jouets"), "#f97316", "smile"],
    ["PET_CARE", label("Care", "Pflege", "Soins"), "#0ea5e9", "heart"],
    ["PET_ACCESSORIES", label("Accessories", "Zubehoer", "Accessoires"), "#7c3aed", "package"],
  ],
  groupNames: ["Fast Moving", "Daily Essentials", "Care Items"],
  features: ["barcode", "memberships"],
  workflow: { mode: "standard", steps: ["Select", "Cart", "Pay", "Receipt"], posBehavior: {} },
  reports: [{ key: "repeat_items", label: label("Repeat items", "Wiederkaeufe", "Achats recurrents") }],
  supports: { supportsMembership: true },
});
