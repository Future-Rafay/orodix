import { createSimpleIndustryTemplate, label } from "@/features/business-templates/template-helpers";

export const serviceBusinessTemplate = createSimpleIndustryTemplate({
  key: "service-business",
  name: label("Service Business", "Dienstleistung", "Service"),
  description: label("Service items, appointments later, invoice and payment workflows.", "Services, Termine spaeter, Rechnung und Zahlung.", "Services, rendez-vous plus tard, facture et paiement."),
  icon: "briefcase-business",
  primaryColor: "#334155",
  secondaryColor: "#0ea5e9",
  categories: [
    ["SERV_SERVICES", label("Services", "Dienstleistungen", "Services"), "#334155", "briefcase"],
    ["SERV_PACKAGES", label("Packages", "Pakete", "Forfaits"), "#0ea5e9", "package"],
    ["SERV_PARTS", label("Parts", "Teile", "Pieces"), "#64748b", "wrench"],
    ["SERV_FEES", label("Fees", "Gebuehren", "Frais"), "#7c3aed", "receipt"],
  ],
  groupNames: ["Popular Services", "Packages", "Service Revenue"],
  features: ["appointments_later", "invoice", "service_revenue"],
  workflow: { mode: "appointment", steps: ["Appointment", "Service", "Invoice", "Payment"], posBehavior: { promptAppointment: true } },
  reports: [
    { key: "appointments", label: label("Appointments", "Termine", "Rendez-vous") },
    { key: "service_revenue", label: label("Service revenue", "Serviceumsatz", "Revenu service") },
  ],
  supports: { supportsAppointments: true, supportsReservations: true, supportsStockTracking: false },
});
