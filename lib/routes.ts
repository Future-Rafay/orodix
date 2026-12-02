import type { Locale } from "@/lib/i18n";
import { defaultLocale, isLocale } from "@/lib/i18n";

export function withLocale(locale: string, path: string) {
  const activeLocale = isLocale(locale) ? locale : defaultLocale;
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const [, firstSegment, ...restSegments] = cleanPath.split("/");
  const pathWithoutLocale = firstSegment && isLocale(firstSegment) ? `/${restSegments.join("/")}` : cleanPath;

  return `/${activeLocale}${pathWithoutLocale === "/" ? "" : pathWithoutLocale}`;
}

export const appRoutePaths = {
  home: "/",
  login: "/login",
  register: "/register",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  onboarding: "/onboarding",
  dashboard: "/dashboard",
  company: "/settings/company",
  businessBehaviors: "/settings/business-behaviors",
  categories: "/catalog/categories",
  newCategory: "/catalog/categories/new",
  items: "/catalog/items",
  newItem: "/catalog/items/new",
  taxProfiles: "/catalog/tax-profiles",
  productGrouping: "/catalog/product-grouping",
  customers: "/customers",
  newCustomer: "/customers/new",
  customerGroups: "/customers/groups",
  customerPaymentTerms: "/customers/payment-terms",
  customerPricingRules: "/customers/pricing-rules",
  invoices: "/sales/invoices",
  newInvoice: "/sales/invoices/new",
  payments: "/sales/payments",
  reminders: "/sales/reminders",
  reminderSettings: "/sales/reminders/settings",
  pos: "/pos",
  posTemplates: "/pos/templates",
  posTerminals: "/pos/terminals",
  newPosTerminal: "/pos/terminals/new",
  posLayouts: "/pos/layouts",
  posRegister: "/pos/register",
  posSettings: "/pos/settings",
  posReturns: "/pos/returns",
  inventory: "/inventory",
  stockOverview: "/inventory/stock-overview",
  inventoryAdjustments: "/inventory/adjustments",
  inventoryLocations: "/inventory/locations",
  operations: "/operations",
  reports: "/reports",
  salesReports: "/reports/sales",
  receivablesReports: "/reports/receivables",
  stockReports: "/reports/stock",
  taxReports: "/reports/tax",
  settings: "/settings",
  branches: "/settings/branches",
  subscriptionPlan: "/subscription/plan",
  subscriptionUsage: "/subscription/usage",
  subscriptionBilling: "/subscription/billing",
  devDbSmokeTest: "/dev/db-smoke-test",
  devRouteCheck: "/dev/route-check",
} as const;

type AppRouteKey = keyof typeof appRoutePaths;

export const appRoutes = Object.fromEntries(
  Object.entries(appRoutePaths).map(([key, path]) => [key, (locale: Locale | string) => withLocale(locale, path)]),
) as Record<AppRouteKey, (locale: Locale | string) => string>;

export const routeCheckDefinitions = [
  { name: "home", path: appRoutePaths.home, exists: true },
  { name: "login", path: appRoutePaths.login, exists: true },
  { name: "register", path: appRoutePaths.register, exists: true },
  { name: "dashboard", path: appRoutePaths.dashboard, exists: true },
  { name: "company", path: appRoutePaths.company, exists: true },
  { name: "categories", path: appRoutePaths.categories, exists: true },
  { name: "newCategory", path: appRoutePaths.newCategory, exists: true },
  { name: "items", path: appRoutePaths.items, exists: true },
  { name: "newItem", path: appRoutePaths.newItem, exists: true },
  { name: "customers", path: appRoutePaths.customers, exists: true },
  { name: "newCustomer", path: appRoutePaths.newCustomer, exists: true },
  { name: "invoices", path: appRoutePaths.invoices, exists: true },
  { name: "newInvoice", path: appRoutePaths.newInvoice, exists: true },
  { name: "pos", path: appRoutePaths.pos, exists: true },
  { name: "posTemplates", path: appRoutePaths.posTemplates, exists: true },
  { name: "posTerminals", path: appRoutePaths.posTerminals, exists: true },
  { name: "newPosTerminal", path: appRoutePaths.newPosTerminal, exists: true },
  { name: "posLayouts", path: appRoutePaths.posLayouts, exists: true },
  { name: "posRegister", path: appRoutePaths.posRegister, exists: true },
  { name: "reports", path: appRoutePaths.reports, exists: true },
  { name: "monthlyInvoicesReport", path: "/reports/monthly-invoices", exists: false },
  { name: "devDbSmokeTest", path: appRoutePaths.devDbSmokeTest, exists: true },
  { name: "devRouteCheck", path: appRoutePaths.devRouteCheck, exists: true },
] as const;
