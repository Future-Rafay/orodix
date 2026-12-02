import { createSimpleIndustryTemplate, label } from "@/features/business-templates/template-helpers";

export const beautyTemplate = createSimpleIndustryTemplate({
  key: "beauty",
  name: label("Beauty", "Beauty", "Beaute"),
  description: label("Products, services, memberships, and appointment-ready workflows.", "Produkte, Services, Mitgliedschaften und Termin-Workflows.", "Produits, services, abonnements et rendez-vous."),
  icon: "sparkles",
  primaryColor: "#db2777",
  secondaryColor: "#f9a8d4",
  categories: [
    ["BEAUTY_SKIN", label("Skin Care", "Hautpflege", "Soins visage"), "#db2777", "sparkles"],
    ["BEAUTY_HAIR", label("Hair Care", "Haarpflege", "Soins cheveux"), "#9333ea", "scissors"],
    ["BEAUTY_SERVICES", label("Services", "Services", "Services"), "#be185d", "calendar"],
    ["BEAUTY_MEMBERSHIP", label("Memberships", "Mitgliedschaften", "Abonnements"), "#f472b6", "badge"],
  ],
  groupNames: ["Popular Services", "Memberships", "Retail Products"],
  features: ["appointments_later", "memberships"],
  recommendedBehaviorModules: ["appointments", "loyalty"],
  workflow: { mode: "appointment", steps: ["Appointment", "Service", "Product", "Payment"], posBehavior: { promptAppointment: true } },
  reports: [{ key: "memberships", label: label("Memberships", "Mitgliedschaften", "Abonnements") }],
  supports: { supportsAppointments: true, supportsMembership: true },
});
