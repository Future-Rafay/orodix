import { createSimpleIndustryTemplate, label } from "@/features/business-templates/template-helpers";

export const electronicsTemplate = createSimpleIndustryTemplate({
  key: "electronics",
  name: label("Electronics", "Elektronik", "Electronique"),
  description: label("Serial, IMEI, warranty, repairs, and registration workflows.", "Seriennummern, IMEI, Garantie, Reparaturen und Registrierung.", "Serie, IMEI, garantie, reparations et enregistrement."),
  icon: "smartphone",
  primaryColor: "#1d4ed8",
  secondaryColor: "#06b6d4",
  categories: [
    ["ELEC_PHONES", label("Phones", "Telefone", "Telephones"), "#1d4ed8", "smartphone"],
    ["ELEC_ACCESSORIES", label("Accessories", "Zubehoer", "Accessoires"), "#06b6d4", "cable"],
    ["ELEC_COMPUTERS", label("Computers", "Computer", "Ordinateurs"), "#334155", "laptop"],
    ["ELEC_REPAIRS", label("Repairs", "Reparaturen", "Reparations"), "#7c3aed", "wrench"],
  ],
  groupNames: ["Fast Moving", "Warranty Items", "Repairs"],
  features: ["imei", "serial_numbers", "warranty"],
  recommendedBehaviorModules: ["serial-tracking", "warranty"],
  workflow: { mode: "serial", steps: ["IMEI", "Warranty", "Pay", "Registration"], posBehavior: { promptSerial: true } },
  reports: [
    { key: "warranty", label: label("Warranty", "Garantie", "Garantie") },
    { key: "imei", label: label("IMEI", "IMEI", "IMEI") },
    { key: "repairs", label: label("Repairs", "Reparaturen", "Reparations") },
  ],
  supports: { supportsVariants: true, supportsReservations: true },
});
