import { appRoutePaths } from "@/lib/routes";

export const navigationGroups = [
  {
    key: "dashboard",
    labelKey: "Navigation.groups.dashboard",
    items: [{ key: "dashboard", labelKey: "Navigation.dashboard.overview", href: appRoutePaths.dashboard, icon: "dashboard" }],
  },
  {
    key: "sales",
    labelKey: "Navigation.groups.sales",
    items: [
      { key: "pos", labelKey: "Navigation.sales.pos", href: appRoutePaths.pos, icon: "pos" },
      { key: "invoices", labelKey: "Navigation.sales.invoices", href: appRoutePaths.invoices, icon: "invoices" },
      { key: "payments", labelKey: "Navigation.sales.payments", href: appRoutePaths.payments, icon: "payments" },
      { key: "reminders", labelKey: "Navigation.sales.reminders", href: appRoutePaths.reminders, icon: "reminders" },
    ],
  },
  {
    key: "catalog",
    labelKey: "Navigation.groups.catalog",
    items: [
      { key: "items", labelKey: "Navigation.catalog.items", href: appRoutePaths.items, icon: "items" },
      { key: "categories", labelKey: "Navigation.catalog.categories", href: appRoutePaths.categories, icon: "categories" },
      { key: "taxProfiles", labelKey: "Navigation.catalog.taxProfiles", href: appRoutePaths.taxProfiles, icon: "taxProfiles" },
      {
        key: "productGrouping",
        labelKey: "Navigation.catalog.productGrouping",
        href: appRoutePaths.productGrouping,
        icon: "productGrouping",
      },
    ],
  },
  {
    key: "customers",
    labelKey: "Navigation.groups.customers",
    items: [
      { key: "customers", labelKey: "Navigation.customers.customers", href: appRoutePaths.customers, icon: "customers" },
      { key: "customerGroups", labelKey: "Navigation.customers.customerGroups", href: appRoutePaths.customerGroups, icon: "customerGroups" },
      {
        key: "customerPaymentTerms",
        labelKey: "Navigation.customers.paymentTerms",
        href: appRoutePaths.customerPaymentTerms,
        icon: "paymentTerms",
      },
      {
        key: "pricingRules",
        labelKey: "Navigation.customers.pricingRules",
        href: appRoutePaths.customerPricingRules,
        icon: "pricingRules",
      },
      {
        key: "emailCampaigns",
        labelKey: "Navigation.customers.emailCampaigns",
        href: "/customers/campaigns",
        icon: "emailCampaigns",
      },
    ],
  },
  {
    key: "inventory",
    labelKey: "Navigation.groups.inventory",
    items: [
      { key: "stockOverview", labelKey: "Navigation.inventory.stockOverview", href: appRoutePaths.stockOverview, icon: "stockOverview" },
      { key: "adjustments", labelKey: "Navigation.inventory.adjustments", href: appRoutePaths.inventoryAdjustments, icon: "adjustments" },
      { key: "locations", labelKey: "Navigation.inventory.locations", href: appRoutePaths.inventoryLocations, icon: "locations" },
    ],
  },
  {
    key: "operations",
    labelKey: "Navigation.groups.operations",
    items: [
      { key: "operationsOverview", labelKey: "Navigation.operations.overview", href: appRoutePaths.operations, icon: "operationsOverview" },
      { key: "fulfillment", labelKey: "Navigation.operations.fulfillment", href: "/operations/fulfillment", icon: "fulfillment" },
      { key: "reservations", labelKey: "Navigation.operations.reservations", href: "/operations/reservations", icon: "reservations" },
      { key: "transfers", labelKey: "Navigation.operations.transfers", href: "/operations/transfers", icon: "transfers" },
      { key: "returns", labelKey: "Navigation.operations.returns", href: "/operations/returns", icon: "returns" },
      { key: "promotions", labelKey: "Navigation.operations.promotions", href: "/operations/promotions", icon: "promotions" },
      { key: "notifications", labelKey: "Navigation.operations.notifications", href: "/operations/notifications", icon: "notifications" },
    ],
  },
  {
    key: "reports",
    labelKey: "Navigation.groups.reports",
    items: [
      { key: "salesReports", labelKey: "Navigation.reports.sales", href: appRoutePaths.salesReports, icon: "salesReports" },
      { key: "receivables", labelKey: "Navigation.reports.receivables", href: appRoutePaths.receivablesReports, icon: "receivables" },
      { key: "stockReports", labelKey: "Navigation.reports.stock", href: appRoutePaths.stockReports, icon: "stockReports" },
      { key: "taxReports", labelKey: "Navigation.reports.tax", href: appRoutePaths.taxReports, icon: "taxReports" },
    ],
  },
  {
    key: "settings",
    labelKey: "Navigation.groups.settings",
    items: [
      { key: "company", labelKey: "Navigation.settings.company", href: appRoutePaths.company, icon: "company" },
      { key: "branches", labelKey: "Navigation.settings.branches", href: appRoutePaths.branches, icon: "branches" },
      { key: "usersRoles", labelKey: "Navigation.settings.usersRoles", href: "/settings/users-roles", icon: "usersRoles" },
      {
        key: "templates",
        labelKey: "Navigation.settings.templates",
        href: "/settings/templates",
        icon: "templates",
      },
      {
        key: "languages",
        labelKey: "Navigation.settings.languages",
        href: "/settings/languages",
        icon: "languages",
      },
      {
        key: "emailSettings",
        labelKey: "Navigation.settings.emailSettings",
        href: "/settings/email",
        icon: "emailSettings",
      },
      {
        key: "helpEditor",
        labelKey: "Navigation.settings.helpEditor",
        href: "/settings/help",
        icon: "helpEditor",
      },
      {
        key: "posSettings",
        labelKey: "Navigation.settings.pos",
        href: appRoutePaths.posLayouts,
        icon: "posSettings",
      },
    ],
  },
  {
    key: "subscription",
    labelKey: "Navigation.groups.subscription",
    items: [
      { key: "plan", labelKey: "Navigation.subscription.plan", href: appRoutePaths.subscriptionPlan, icon: "subscriptionPlan" },
      { key: "usage", labelKey: "Navigation.subscription.usage", href: appRoutePaths.subscriptionUsage, icon: "subscriptionUsage" },
      {
        key: "billing",
        labelKey: "Navigation.subscription.billing",
        href: appRoutePaths.subscriptionBilling,
        icon: "subscriptionBilling",
      },
    ],
  },
] as const;

export type NavigationGroup = (typeof navigationGroups)[number];
export type NavigationItem = NavigationGroup["items"][number];

/** The nav entry a page belongs to: the longest href that matches, so only one item is ever active. */
export function findActiveNavItem(pathnameWithoutLocale: string) {
  let best: { group: NavigationGroup; item: NavigationItem } | null = null;
  for (const group of navigationGroups) {
    for (const item of group.items) {
      const matches = pathnameWithoutLocale === item.href || pathnameWithoutLocale.startsWith(`${item.href}/`);
      if (matches && (!best || item.href.length > best.item.href.length)) best = { group, item };
    }
  }
  return best;
}
