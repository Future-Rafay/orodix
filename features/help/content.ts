import type { Locale } from "@/lib/i18n";

export type HelpModule =
  | "getting-started"
  | "catalog"
  | "customers"
  | "invoicing"
  | "pos"
  | "ecommerce"
  | "inventory"
  | "reports"
  | "settings";

export type HelpArticle = {
  slug: string;
  module: HelpModule;
  order: number;
  related: string[];
  translations: Record<
    Locale,
    {
      title: string;
      summary: string;
      overview: string;
      concepts: string[];
      features: string[];
      dataModel: string;
      workflow: string[];
      mandatoryFields: string[];
      optionalFields: string[];
      bestPractices: string[];
      commonMistakes: string[];
    }
  >;
};

export const helpModuleLabels: Record<Locale, Record<HelpModule, string>> = {
  en: {
    "getting-started": "Getting Started",
    catalog: "Items & Catalog",
    customers: "Customers",
    invoicing: "Invoicing",
    pos: "POS",
    ecommerce: "eCommerce",
    inventory: "Inventory",
    reports: "Reports",
    settings: "Settings",
  },
  de: {
    "getting-started": "Erste Schritte",
    catalog: "Artikel & Katalog",
    customers: "Kunden",
    invoicing: "Rechnungen",
    pos: "POS",
    ecommerce: "eCommerce",
    inventory: "Bestand",
    reports: "Berichte",
    settings: "Einstellungen",
  },
  fr: {
    "getting-started": "Bien demarrer",
    catalog: "Articles & catalogue",
    customers: "Clients",
    invoicing: "Facturation",
    pos: "POS",
    ecommerce: "eCommerce",
    inventory: "Stock",
    reports: "Rapports",
    settings: "Parametres",
  },
};

function article(params: {
  slug: string;
  module: HelpModule;
  order: number;
  title: string;
  summary: string;
  overview: string;
  concepts: string[];
  features: string[];
  dataModel: string;
  workflow: string[];
  mandatoryFields: string[];
  optionalFields: string[];
  bestPractices: string[];
  commonMistakes: string[];
  related?: string[];
}): HelpArticle {
  const translations = {
    en: {
      title: params.title,
      summary: params.summary,
      overview: params.overview,
      concepts: params.concepts,
      features: params.features,
      dataModel: params.dataModel,
      workflow: params.workflow,
      mandatoryFields: params.mandatoryFields,
      optionalFields: params.optionalFields,
      bestPractices: params.bestPractices,
      commonMistakes: params.commonMistakes,
    },
    de: {
      title: params.title,
      summary: params.summary,
      overview: params.overview,
      concepts: params.concepts,
      features: params.features,
      dataModel: params.dataModel,
      workflow: params.workflow,
      mandatoryFields: params.mandatoryFields,
      optionalFields: params.optionalFields,
      bestPractices: params.bestPractices,
      commonMistakes: params.commonMistakes,
    },
    fr: {
      title: params.title,
      summary: params.summary,
      overview: params.overview,
      concepts: params.concepts,
      features: params.features,
      dataModel: params.dataModel,
      workflow: params.workflow,
      mandatoryFields: params.mandatoryFields,
      optionalFields: params.optionalFields,
      bestPractices: params.bestPractices,
      commonMistakes: params.commonMistakes,
    },
  };

  return {
    slug: params.slug,
    module: params.module,
    order: params.order,
    related: params.related ?? [],
    translations,
  };
}

export const helpArticles: HelpArticle[] = [
  article({
    slug: "getting-started-workspace",
    module: "getting-started",
    order: 1,
    title: "Set up your workspace",
    summary: "Create the initial tenant, branch, catalog, customer, and operational defaults before selling.",
    overview: "Orodix starts with a tenant workspace. The workspace contains branches, users, catalog data, customers, inventory locations, and sales documents.",
    concepts: ["Tenant workspace", "Default branch", "Locale", "Currency", "User roles"],
    features: ["Tenant onboarding", "Branch-aware setup", "Multilingual defaults", "Protected dashboard access"],
    dataModel: "The core setup uses tenants, tenant_memberships, branches, and tenant-level configuration records.",
    workflow: ["Create the workspace", "Confirm the default branch", "Add catalog items", "Add customers", "Review inventory and invoice defaults"],
    mandatoryFields: ["Company name", "First branch", "Default country", "Default currency", "Default locale"],
    optionalFields: ["Additional branches", "Extra users", "Document templates", "Inventory locations"],
    bestPractices: ["Set realistic branch names before issuing documents", "Keep default locale aligned with your main customer language", "Invite staff only after roles are clear"],
    commonMistakes: ["Skipping branch setup", "Using test customer data in production documents", "Mixing personal and company email identities"],
    related: ["create-invoice", "manage-catalog-items"],
  }),
  article({
    slug: "manage-catalog-items",
    module: "catalog",
    order: 2,
    title: "Manage items and catalog data",
    summary: "Maintain products, services, translations, tax profiles, prices, and inventory tracking settings.",
    overview: "Catalog items are reused by invoices, POS, ecommerce storefronts, inventory, and reporting.",
    concepts: ["SKU", "Product vs service", "Tax profile", "Inventory tracking", "Translations"],
    features: ["Item master data", "Localized names", "Base price and cost", "Tax profile assignment", "Inventory flags"],
    dataModel: "Catalog uses catalog_items, categories, subcategories, and tax_profiles. Inventory movements reference catalog items.",
    workflow: ["Create categories and tax profiles", "Add an item", "Add localized names", "Set price and tax", "Enable inventory tracking when stock should be ledger-controlled"],
    mandatoryFields: ["SKU", "Item type", "Name", "Unit of measure", "Tax profile", "Base price"],
    optionalFields: ["Barcode", "Description", "Category", "Cost price", "Image", "Reorder level"],
    bestPractices: ["Use stable SKUs", "Translate customer-facing names", "Enable inventory tracking only for stocked products"],
    commonMistakes: ["Changing SKUs casually", "Forgetting tax profile assignment", "Tracking inventory for services"],
    related: ["inventory-stock-movements", "storefront-products"],
  }),
  article({
    slug: "manage-customers",
    module: "customers",
    order: 3,
    title: "Manage customer records",
    summary: "Store billing identity, addresses, language preference, groups, and payment terms.",
    overview: "Customer records power invoices, reminders, ecommerce orders, account history, and future portal access.",
    concepts: ["Customer code", "Billing address", "Preferred locale", "Customer group", "Payment terms"],
    features: ["Customer profiles", "Billing and shipping addresses", "Customer groups", "Payment terms", "Pricing-rule readiness"],
    dataModel: "Customer data is stored in customers, customer_addresses, customer_groups, and payment_terms.",
    workflow: ["Create customer", "Add billing details", "Choose preferred locale", "Assign group and payment terms", "Use the customer on invoices or orders"],
    mandatoryFields: ["Display name", "Customer code", "Billing identity"],
    optionalFields: ["VAT number", "Addresses", "Customer group", "Payment terms", "Notes"],
    bestPractices: ["Keep legal billing names accurate", "Use customer groups for pricing and reporting", "Set preferred locale before sending documents"],
    commonMistakes: ["Duplicating the same customer", "Missing address details before issuing invoices", "Using internal notes as customer-facing text"],
    related: ["create-invoice"],
  }),
  article({
    slug: "create-invoice",
    module: "invoicing",
    order: 4,
    title: "Create and issue an invoice",
    summary: "Build a draft invoice, add line items, apply tax and discounts, issue it, then track payment.",
    overview: "Invoices represent commercial transactions. Drafts can be edited; issued invoices become snapshot-based records.",
    concepts: ["Draft invoice", "Issued invoice", "Line item", "Tax", "Payment term", "Snapshot"],
    features: ["Draft editing", "Line calculation", "Document numbering", "Issue workflow", "Payments and reminders"],
    dataModel: "Invoices use invoices, invoice_lines, invoice_payments, payment_allocations, status history, and activity logs.",
    workflow: ["Create draft", "Select customer", "Add items", "Apply discounts if needed", "Issue invoice", "Send to customer", "Record payment"],
    mandatoryFields: ["Customer", "Branch", "Issue date", "Due date", "At least one line", "Price and tax"],
    optionalFields: ["Reference number", "Discount", "Customer note", "Internal note", "Template"],
    bestPractices: ["Review totals before issue", "Use internal notes for staff-only context", "Record payments as compensating records"],
    commonMistakes: ["Issuing before customer data is complete", "Editing master item data expecting issued invoices to change", "Recording payments against draft invoices"],
    related: ["manage-customers", "inventory-stock-movements"],
  }),
  article({
    slug: "use-pos",
    module: "pos",
    order: 5,
    title: "Use POS terminals",
    summary: "Set up a terminal, open a register session, scan products, complete sales, print receipts, and close the session.",
    overview: "POS is optimized for branch selling and uses the same catalog, customer, tax, payment, and inventory foundations.",
    concepts: ["Terminal", "Register session", "Cash drawer", "Barcode scan", "Receipt", "Session variance"],
    features: ["Terminal setup", "Open and close session", "Product search", "Barcode scanning", "Payment summary", "Receipt reprint"],
    dataModel: "POS uses pos_terminals, pos_register_sessions, POS sales documents, payments, receipt snapshots, and inventory movements.",
    workflow: ["Configure terminal", "Open session", "Add or scan products", "Select payment method", "Complete sale", "Print receipt", "Close session"],
    mandatoryFields: ["Terminal", "Branch", "Open session if required", "Cart items", "Payment method", "Payment amount"],
    optionalFields: ["Customer", "Manual discount", "Default location", "Receipt notes"],
    bestPractices: ["Open sessions before trading", "Use barcode scanning for speed", "Close sessions daily", "Investigate cash variances"],
    commonMistakes: ["Selling on the wrong branch terminal", "Skipping session close", "Using manual discounts without permission rules"],
    related: ["inventory-stock-movements", "manage-catalog-items"],
  }),
  article({
    slug: "storefront-products",
    module: "ecommerce",
    order: 6,
    title: "Publish products online",
    summary: "Prepare storefront products, localized content, availability behavior, and order lifecycle expectations.",
    overview: "eCommerce storefronts reuse shared catalog items while adding public titles, slugs, descriptions, visibility, and ordering behavior.",
    concepts: ["Storefront", "Publication", "Slug", "Availability", "Order lifecycle", "Backorder"],
    features: ["Storefront catalog", "Localized product pages", "Search and category pages", "Checkout foundations", "Order status"],
    dataModel: "Storefronts use storefronts, storefront_product_publications, translations, cart/order structures, and shared invoices or sales documents.",
    workflow: ["Create storefront", "Select products", "Add translations and slugs", "Publish products", "Review checkout and order behavior"],
    mandatoryFields: ["Storefront", "Product", "Published status", "Slug", "Price", "Tax profile"],
    optionalFields: ["SEO title", "SEO description", "Short description", "Availability window", "Backorder flag"],
    bestPractices: ["Use clear public product names", "Preview localized pages", "Align stock behavior with fulfillment process"],
    commonMistakes: ["Publishing products without inventory policy", "Using duplicate slugs", "Leaving untranslated customer-facing text"],
    related: ["manage-catalog-items", "inventory-stock-movements"],
  }),
  article({
    slug: "inventory-stock-movements",
    module: "inventory",
    order: 7,
    title: "Understand inventory movements, reservations, transfers, and returns",
    summary: "Use ledger movements and operational records to keep stock auditable across all channels.",
    overview: "Inventory is ledger-based. Stock is not silently overwritten; reservations, transfers, returns, and adjustments create auditable records.",
    concepts: ["Stock movement", "Reservation", "Allocation", "Transfer out", "Transfer in", "Return restock", "Available-to-sell"],
    features: ["Stock overview", "Manual adjustments", "Reservations", "Transfer send and receive", "Return restocking", "Available-to-sell calculations"],
    dataModel: "Inventory uses inventory_movements, inventory_locations, inventory_reservations, inventory_allocations, inventory_transfers, and return lines.",
    workflow: ["Review stock on hand", "Reserve stock when fulfillment is delayed", "Send transfer from source branch", "Receive transfer at destination", "Complete returns with restock decisions"],
    mandatoryFields: ["Item", "Branch", "Quantity", "Movement source", "Location when required"],
    optionalFields: ["Notes", "Expiration date", "Reason code", "Restock condition"],
    bestPractices: ["Use reservations for delayed ecommerce fulfillment", "Receive only quantities that were sent unless approved", "Separate damaged returns from sellable stock"],
    commonMistakes: ["Editing stock counts directly", "Receiving more than sent without approval", "Restocking damaged goods as sellable"],
    related: ["use-pos", "storefront-products"],
  }),
  article({
    slug: "read-reports",
    module: "reports",
    order: 8,
    title: "Read operational reports",
    summary: "Use sales, receivables, stock, tax, and operations reports to understand performance.",
    overview: "Reports combine financial and operational dimensions so teams can filter by tenant, branch, channel, customer, item, status, and date.",
    concepts: ["Sales by branch", "Receivables", "Stock on hand", "Tax base", "Channel attribution"],
    features: ["Sales report", "Receivables report", "Stock report", "Tax report", "Omnichannel operations dashboard"],
    dataModel: "Reports are generated from invoices, payments, inventory movements, reservations, returns, transfers, and activity logs.",
    workflow: ["Choose report", "Set date range", "Filter branch or channel", "Review totals", "Investigate source documents"],
    mandatoryFields: ["Tenant context", "Date range where applicable"],
    optionalFields: ["Branch", "Customer", "Item", "Channel", "Status"],
    bestPractices: ["Filter by branch for operational accountability", "Compare stock and reservations before purchasing", "Review overdue receivables regularly"],
    commonMistakes: ["Mixing financial status with fulfillment status", "Ignoring channel attribution", "Using reports before source data is posted"],
    related: ["create-invoice", "inventory-stock-movements"],
  }),
  article({
    slug: "configure-settings",
    module: "settings",
    order: 9,
    title: "Configure settings safely",
    summary: "Manage company settings, branches, users, templates, languages, email, POS, and subscription settings.",
    overview: "Settings control tenant-wide behavior and should be changed carefully because they affect documents, permissions, and operational workflows.",
    concepts: ["Company profile", "Branch", "Role", "Template", "Language", "POS configuration", "Subscription"],
    features: ["Company settings", "Branch setup", "Users and roles", "Templates", "Languages", "Email settings", "POS settings"],
    dataModel: "Settings update tenant, branch, membership, template, language, POS terminal, and subscription records.",
    workflow: ["Review current settings", "Change one area at a time", "Test the workflow", "Document operational changes", "Train affected users"],
    mandatoryFields: ["Tenant", "Authorized user", "Required fields for selected setting"],
    optionalFields: ["Branding", "Additional branches", "Extra languages", "Email sender identity"],
    bestPractices: ["Restrict settings to admins", "Test template changes before customer use", "Keep branch records current"],
    commonMistakes: ["Granting broad roles unnecessarily", "Changing templates without review", "Disabling languages still used by customers"],
    related: ["getting-started-workspace"],
  }),
];

export function getHelpArticle(slug: string) {
  return helpArticles.find((articleEntry) => articleEntry.slug === slug) ?? null;
}

export function getHelpArticleTitle(slug: string, locale: Locale) {
  return getHelpArticle(slug)?.translations[locale].title ?? null;
}

export function searchHelpArticles(params: { locale: Locale; query?: string; module?: HelpModule }) {
  const normalizedQuery = params.query?.trim().toLowerCase();

  return helpArticles
    .filter((articleEntry) => !params.module || articleEntry.module === params.module)
    .filter((articleEntry) => {
      if (!normalizedQuery) {
        return true;
      }

      const translation = articleEntry.translations[params.locale];
      const haystack = [
        translation.title,
        translation.summary,
        translation.overview,
        ...translation.concepts,
        ...translation.features,
        ...translation.workflow,
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(normalizedQuery);
    })
    .sort((left, right) => left.order - right.order);
}
