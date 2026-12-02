import { bakeryTemplate } from "@/features/business-templates/bakery";
import { beautyTemplate } from "@/features/business-templates/beauty";
import { electronicsTemplate } from "@/features/business-templates/electronics";
import { fashionTemplate } from "@/features/business-templates/fashion";
import { generalRetailTemplate } from "@/features/business-templates/general-retail";
import { groceryTemplate } from "@/features/business-templates/grocery";
import { hardwareTemplate } from "@/features/business-templates/hardware";
import { petShopTemplate } from "@/features/business-templates/pet-shop";
import { pharmacyTemplate } from "@/features/business-templates/pharmacy";
import { restaurantTemplate } from "@/features/business-templates/restaurant";
import { serviceBusinessTemplate } from "@/features/business-templates/service-business";
import {
  createSimpleIndustryTemplate,
  label,
} from "@/features/business-templates/template-helpers";

const cafeTemplate = createSimpleIndustryTemplate({
  key: "cafe",
  name: label("Cafe", "Cafe", "Cafe"),
  description: label("Coffee, pastry, drinks, tables, and quick counter sales.", "Kaffee, Gebaeck, Getraenke, Tische und Thekenverkauf.", "Cafe, patisserie, boissons, tables et comptoir."),
  icon: "coffee",
  primaryColor: "#78350f",
  secondaryColor: "#f59e0b",
  categories: [
    ["CAFE_COFFEE", label("Coffee", "Kaffee", "Cafe"), "#78350f", "coffee"],
    ["CAFE_TEA", label("Tea", "Tee", "The"), "#65a30d", "cup-soda"],
    ["CAFE_PASTRY", label("Pastry", "Gebaeck", "Patisserie"), "#b45309", "croissant"],
    ["CAFE_COLD_DRINKS", label("Cold Drinks", "Kalte Getraenke", "Boissons froides"), "#0ea5e9", "cup-soda"],
  ],
  groupNames: ["Fast Moving", "Cafe Favorites", "Daily Specials"],
  features: ["tables", "daily_specials", "fast_scan"],
  recommendedBehaviorModules: ["kitchen", "modifiers", "weighted-items", "loyalty"],
  workflow: { mode: "restaurant", steps: ["Order", "Bill", "Payment"], posBehavior: { stayInCategoryMode: true } },
  reports: [{ key: "top_drinks", label: label("Top drinks", "Top-Getraenke", "Boissons populaires") }],
  supports: { supportsRestaurantTables: true, supportsKitchen: true },
});

const convenienceStoreTemplate = createSimpleIndustryTemplate({
  key: "convenience-store",
  name: label("Convenience Store", "Convenience Store", "Superette"),
  description: label("Fast scan grocery and daily essentials.", "Schneller Scan fuer Lebensmittel und Alltag.", "Scan rapide pour epicerie et essentiels."),
  icon: "store",
  primaryColor: "#16a34a",
  secondaryColor: "#f97316",
  categories: [
    ["CONV_DRINKS", label("Drinks", "Getraenke", "Boissons"), "#0ea5e9", "cup-soda"],
    ["CONV_SNACKS", label("Snacks", "Snacks", "Snacks"), "#f97316", "cookie"],
    ["CONV_DAIRY", label("Dairy", "Milchprodukte", "Produits laitiers"), "#2563eb", "milk"],
    ["CONV_HOUSEHOLD", label("Household", "Haushalt", "Maison"), "#64748b", "home"],
  ],
  groupNames: ["Fast Moving", "Daily Essentials", "Promotions"],
  features: ["barcode", "fast_scan", "returns"],
  recommendedBehaviorModules: ["weighted-items", "expiry-batch", "loyalty", "age-restriction"],
  workflow: { mode: "scan", steps: ["Scan", "Cart", "Pay", "Receipt"], posBehavior: { stayInScanMode: true } },
  reports: [{ key: "fast_movers", label: label("Fast movers", "Schnelldreher", "Meilleures ventes") }],
  supports: { supportsBarcode: true, supportsScale: true },
});

const mobileShopTemplate = createSimpleIndustryTemplate({
  key: "mobile-shop",
  name: label("Mobile Shop", "Handyshop", "Boutique mobile"),
  description: label("Phones, accessories, IMEI, warranty, and repair intake.", "Telefone, Zubehoer, IMEI, Garantie und Reparaturen.", "Telephones, accessoires, IMEI, garantie et reparations."),
  icon: "smartphone",
  primaryColor: "#1d4ed8",
  secondaryColor: "#06b6d4",
  categories: [
    ["MOB_PHONES", label("Phones", "Telefone", "Telephones"), "#1d4ed8", "smartphone"],
    ["MOB_ACCESSORIES", label("Accessories", "Zubehoer", "Accessoires"), "#06b6d4", "cable"],
    ["MOB_REPAIRS", label("Repairs", "Reparaturen", "Reparations"), "#7c3aed", "wrench"],
  ],
  groupNames: ["Warranty Items", "Fast Moving", "Repairs"],
  features: ["imei", "serial_numbers", "warranty"],
  recommendedBehaviorModules: ["serial-tracking", "warranty"],
  workflow: { mode: "serial", steps: ["IMEI", "Warranty", "Pay", "Registration"], posBehavior: { promptSerial: true } },
  reports: [{ key: "imei", label: label("IMEI", "IMEI", "IMEI") }],
  supports: { supportsVariants: true, supportsReservations: true },
});

const flowerShopTemplate = createSimpleIndustryTemplate({
  key: "flower-shop",
  name: label("Flower Shop", "Blumenladen", "Fleuriste"),
  description: label("Bouquets, plants, gifts, and reservation-ready orders.", "Straeusse, Pflanzen, Geschenke und Reservierungen.", "Bouquets, plantes, cadeaux et reservations."),
  icon: "flower",
  primaryColor: "#16a34a",
  secondaryColor: "#db2777",
  categories: [
    ["FLOR_BOUQUETS", label("Bouquets", "Straeusse", "Bouquets"), "#db2777", "flower"],
    ["FLOR_PLANTS", label("Plants", "Pflanzen", "Plantes"), "#16a34a", "leaf"],
    ["FLOR_GIFTS", label("Gifts", "Geschenke", "Cadeaux"), "#f97316", "gift"],
  ],
  groupNames: ["Seasonal", "Popular Bouquets", "Reservations"],
  features: ["reservations", "seasonal"],
  workflow: { mode: "standard", steps: ["Select", "Reserve", "Pay", "Delivery"], posBehavior: {} },
  reports: [{ key: "seasonal_sales", label: label("Seasonal sales", "Saisonverkaeufe", "Ventes saisonnieres") }],
  supports: { supportsReservations: true },
});

const laundryTemplate = createSimpleIndustryTemplate({
  key: "laundry",
  name: label("Laundry", "Waescherei", "Blanchisserie"),
  description: label("Service tickets, pickup, delivery, and payment workflow.", "Service-Tickets, Abholung, Lieferung und Zahlung.", "Tickets service, collecte, livraison et paiement."),
  icon: "washing-machine",
  primaryColor: "#0ea5e9",
  secondaryColor: "#64748b",
  categories: [
    ["LAUNDRY_WASH", label("Wash", "Waschen", "Lavage"), "#0ea5e9", "waves"],
    ["LAUNDRY_DRY_CLEAN", label("Dry Clean", "Chemische Reinigung", "Nettoyage a sec"), "#64748b", "shirt"],
    ["LAUNDRY_IRON", label("Ironing", "Buegeln", "Repassage"), "#f97316", "sparkles"],
  ],
  groupNames: ["Popular Services", "Pickup Orders", "Delivery Orders"],
  features: ["service_tickets", "appointments_later"],
  workflow: { mode: "appointment", steps: ["Intake", "Service", "Invoice", "Payment"], posBehavior: { promptAppointment: true } },
  reports: [{ key: "service_revenue", label: label("Service revenue", "Serviceumsatz", "Revenu service") }],
  supports: { supportsAppointments: true, supportsReservations: true, supportsStockTracking: false },
});

const gymTemplate = createSimpleIndustryTemplate({
  key: "gym",
  name: label("Gym", "Fitnessstudio", "Salle de sport"),
  description: label("Memberships, subscriptions, attendance, and retail items.", "Mitgliedschaften, Abos, Anwesenheit und Retail.", "Abonnements, membres, presence et retail."),
  icon: "dumbbell",
  primaryColor: "#111827",
  secondaryColor: "#ef4444",
  categories: [
    ["GYM_MEMBERSHIPS", label("Memberships", "Mitgliedschaften", "Abonnements"), "#111827", "badge"],
    ["GYM_CLASSES", label("Classes", "Kurse", "Cours"), "#ef4444", "calendar"],
    ["GYM_RETAIL", label("Retail", "Retail", "Retail"), "#2563eb", "shopping-bag"],
  ],
  groupNames: ["Memberships", "Classes", "Retail"],
  features: ["subscriptions", "members", "attendance"],
  workflow: { mode: "appointment", steps: ["Member", "Attendance", "Service", "Payment"], posBehavior: { promptAppointment: true } },
  reports: [{ key: "attendance", label: label("Attendance", "Anwesenheit", "Presence") }],
  supports: { supportsMembership: true, supportsAppointments: true, supportsStockTracking: false },
});

const salonTemplate = createSimpleIndustryTemplate({
  key: "salon",
  name: label("Salon", "Salon", "Salon"),
  description: label("Appointments, services, beauty retail, and memberships.", "Termine, Services, Beauty-Retail und Mitgliedschaften.", "Rendez-vous, services, produits beaute et abonnements."),
  icon: "scissors",
  primaryColor: "#be185d",
  secondaryColor: "#f9a8d4",
  categories: [
    ["SALON_SERVICES", label("Services", "Services", "Services"), "#be185d", "scissors"],
    ["SALON_PRODUCTS", label("Products", "Produkte", "Produits"), "#db2777", "sparkles"],
    ["SALON_MEMBERSHIP", label("Memberships", "Mitgliedschaften", "Abonnements"), "#9333ea", "badge"],
  ],
  groupNames: ["Popular Services", "Retail Products", "Memberships"],
  features: ["appointments_later", "memberships"],
  recommendedBehaviorModules: ["appointments", "loyalty"],
  workflow: { mode: "appointment", steps: ["Appointment", "Service", "Product", "Payment"], posBehavior: { promptAppointment: true } },
  reports: [{ key: "service_revenue", label: label("Service revenue", "Serviceumsatz", "Revenu service") }],
  supports: { supportsAppointments: true, supportsMembership: true },
});

const clinicTemplate = createSimpleIndustryTemplate({
  key: "clinic",
  name: label("Clinic", "Klinik", "Clinique"),
  description: label("Appointments, services, invoices, and payment workflows.", "Termine, Leistungen, Rechnungen und Zahlungen.", "Rendez-vous, services, factures et paiements."),
  icon: "stethoscope",
  primaryColor: "#047857",
  secondaryColor: "#0ea5e9",
  categories: [
    ["CLINIC_CONSULT", label("Consultation", "Beratung", "Consultation"), "#047857", "stethoscope"],
    ["CLINIC_SERVICES", label("Services", "Leistungen", "Services"), "#0ea5e9", "briefcase"],
    ["CLINIC_PRODUCTS", label("Products", "Produkte", "Produits"), "#64748b", "package"],
  ],
  groupNames: ["Consultations", "Services", "Products"],
  features: ["appointments_later", "service_revenue"],
  workflow: { mode: "appointment", steps: ["Appointment", "Service", "Invoice", "Payment"], posBehavior: { promptAppointment: true } },
  reports: [{ key: "appointments", label: label("Appointments", "Termine", "Rendez-vous") }],
  supports: { supportsAppointments: true, supportsReservations: true },
});

const wholesaleTemplate = createSimpleIndustryTemplate({
  key: "wholesale",
  name: label("Wholesale", "Grosshandel", "Vente en gros"),
  description: label("Bulk catalog, customer pricing, stock, and returns.", "Bulk-Katalog, Kundenpreise, Bestand und Retouren.", "Catalogue gros, prix client, stock et retours."),
  icon: "boxes",
  primaryColor: "#334155",
  secondaryColor: "#f97316",
  categories: [
    ["WHOLE_BULK", label("Bulk Items", "Bulk-Artikel", "Articles en gros"), "#334155", "boxes"],
    ["WHOLE_CASES", label("Cases", "Kisten", "Caisses"), "#64748b", "package"],
    ["WHOLE_SPECIALS", label("Specials", "Angebote", "Promotions"), "#f97316", "badge-percent"],
  ],
  groupNames: ["Bulk Fast Moving", "Customer Specials", "Returns"],
  features: ["barcode", "stock_tracking", "customer_pricing"],
  workflow: { mode: "standard", steps: ["Customer", "Select", "Invoice", "Payment"], posBehavior: {} },
  reports: [{ key: "customer_sales", label: label("Customer sales", "Kundenverkaeufe", "Ventes client") }],
});

const warehouseTemplate = createSimpleIndustryTemplate({
  key: "warehouse",
  name: label("Warehouse", "Lager", "Entrepot"),
  description: label("Stock-heavy operations, barcode movement, and fulfillment-ready setup.", "Bestandsstarke Prozesse, Barcode-Bewegungen und Fulfillment.", "Operations stock, codes-barres et preparation."),
  icon: "warehouse",
  primaryColor: "#475569",
  secondaryColor: "#14b8a6",
  categories: [
    ["WARE_STOCK", label("Stock Items", "Lagerartikel", "Articles stock"), "#475569", "warehouse"],
    ["WARE_FAST", label("Fast Moving", "Schnelldreher", "Meilleures ventes"), "#0f766e", "zap"],
    ["WARE_RESERVED", label("Reserved", "Reserviert", "Reserve"), "#f97316", "package-check"],
  ],
  groupNames: ["Fast Moving", "Reserved", "Transfers"],
  features: ["barcode", "stock_tracking", "reservations"],
  workflow: { mode: "scan", steps: ["Scan", "Reserve", "Pick", "Dispatch"], posBehavior: { stayInScanMode: true } },
  reports: [{ key: "stock_turnover", label: label("Stock turnover", "Lagerumschlag", "Rotation stock") }],
  supports: { supportsReservations: true },
});

export const BUSINESS_TEMPLATES = [
  restaurantTemplate,
  cafeTemplate,
  bakeryTemplate,
  groceryTemplate,
  convenienceStoreTemplate,
  fashionTemplate,
  mobileShopTemplate,
  electronicsTemplate,
  pharmacyTemplate,
  beautyTemplate,
  hardwareTemplate,
  flowerShopTemplate,
  petShopTemplate,
  laundryTemplate,
  gymTemplate,
  salonTemplate,
  clinicTemplate,
  serviceBusinessTemplate,
  generalRetailTemplate,
  wholesaleTemplate,
  warehouseTemplate,
] as const;

export function getBusinessTemplate(templateKey: string) {
  return BUSINESS_TEMPLATES.find((template) => template.key === templateKey);
}

export const POS_BUSINESS_TEMPLATES = BUSINESS_TEMPLATES;

export type RegisteredBusinessTemplate = (typeof BUSINESS_TEMPLATES)[number];
