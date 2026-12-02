import { createSimpleIndustryTemplate, label } from "@/features/business-templates/template-helpers";

export const pharmacyTemplate = createSimpleIndustryTemplate({
  key: "pharmacy",
  name: label("Pharmacy", "Apotheke", "Pharmacie"),
  description: label("Batch, expiry, wellness, and prescription-ready structure.", "Chargen, Ablaufdaten, Wellness und Rezept-Struktur.", "Lots, expirations, bien-etre et structure ordonnance."),
  icon: "pill",
  primaryColor: "#047857",
  secondaryColor: "#0ea5e9",
  categories: [
    ["PHARM_MEDICINE", label("Medicine", "Medikamente", "Medicaments"), "#047857", "pill"],
    ["PHARM_WELLNESS", label("Wellness", "Wellness", "Bien-etre"), "#0ea5e9", "heart"],
    ["PHARM_BABY", label("Baby Care", "Babypflege", "Soins bebe"), "#f472b6", "baby"],
    ["PHARM_FIRST_AID", label("First Aid", "Erste Hilfe", "Premiers secours"), "#dc2626", "cross"],
  ],
  groupNames: ["Fast Moving", "Expiry Watch", "Prescription Later", "Wellness"],
  features: ["batch", "expiry", "prescriptions_later"],
  recommendedBehaviorModules: ["expiry-batch", "age-restriction", "loyalty"],
  workflow: { mode: "standard", steps: ["Search", "Batch", "Pay", "Receipt"], posBehavior: {} },
  reports: [{ key: "expiry", label: label("Expiry tracking", "Ablaufdaten", "Expirations") }],
  supports: { supportsLotTracking: true, supportsExpiryTracking: true, supportsReturns: false },
});
