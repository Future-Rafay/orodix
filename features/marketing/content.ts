import type { Locale } from "@/lib/i18n";

type MarketingContent = {
  nav: {
    features: string;
    pricing: string;
    help: string;
    login: string;
    signup: string;
    dashboard: string;
    logout: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    description: string;
    primaryCta: string;
    secondaryCta: string;
    proof: string[];
  };
  pillars: Array<{
    title: string;
    description: string;
    features: string[];
  }>;
  features: Array<{
    title: string;
    description: string;
  }>;
  workflow: {
    title: string;
    description: string;
    steps: string[];
  };
  useCases: Array<{
    title: string;
    description: string;
  }>;
  pricing: {
    title: string;
    description: string;
    plans: Array<{
      name: string;
      price: string;
      description: string;
      features: string[];
      cta: string;
    }>;
  };
  trust: {
    title: string;
    points: string[];
  };
  cta: {
    title: string;
    description: string;
    action: string;
  };
  footer: {
    product: string;
    contact: string;
    legal: string;
  };
};

export const marketingContent: Record<Locale, MarketingContent> = {
  en: {
    nav: {
      features: "Features",
      pricing: "Pricing",
      help: "Help / Docs",
      login: "Login",
      signup: "Sign Up",
      dashboard: "Dashboard",
      logout: "Logout",
    },
    hero: {
      eyebrow: "Unified commerce for growing teams",
      title: "One system for invoicing, POS, and online sales",
      description:
        "Run invoices, in-store selling, ecommerce orders, inventory, customers, taxes, payments, and branch operations from one shared platform.",
      primaryCta: "Start Free",
      secondaryCta: "See Demo",
      proof: ["Invoice + POS + eCommerce", "Shared stock truth", "EN / DE / FR ready"],
    },
    pillars: [
      {
        title: "Invoicing",
        description: "Create compliant multilingual invoices, issue documents, track payments, and keep historical snapshots intact.",
        features: ["Draft and issue workflow", "Payment tracking", "Templates and reminders"],
      },
      {
        title: "POS",
        description: "Sell from branch terminals with register sessions, barcode-friendly workflows, receipts, and shared catalog data.",
        features: ["Open and close sessions", "Fast product lookup", "Receipt-ready sales"],
      },
      {
        title: "eCommerce",
        description: "Publish products online, accept storefront orders, and coordinate stock with the same backend used by POS and invoices.",
        features: ["Storefront catalog", "Checkout foundations", "Order lifecycle"],
      },
    ],
    features: [
      { title: "Shared inventory", description: "One ledger powers stock on hand, reservations, transfers, returns, and available-to-sell." },
      { title: "Multilingual by design", description: "Admin UI, documents, storefronts, and help content support English, German, and French." },
      { title: "Custom templates", description: "Document and receipt output are designed for tenant-specific branding and language needs." },
      { title: "Powerful reporting", description: "Track sales, receivables, stock, taxes, branch activity, and omnichannel operations." },
      { title: "Flexible pricing and taxes", description: "Use catalog pricing, discounts, customer rules, tax profiles, and promotion logic." },
      { title: "Omnichannel operations", description: "Fulfillment, reservations, transfers, returns, approvals, and notifications stay connected." },
    ],
    workflow: {
      title: "A single operational flow",
      description: "Add products once, sell through every channel, then let the platform preserve stock, customer, payment, and reporting context.",
      steps: ["Add products", "Sell online or in store", "Track inventory", "Manage customers", "Generate reports"],
    },
    useCases: [
      { title: "Retail shop with POS", description: "Run branch terminals, receipts, daily sessions, and stock movements from one workspace." },
      { title: "Service business invoicing", description: "Issue multilingual invoices, follow up payments, and keep customer records organized." },
      { title: "Hybrid store", description: "Sell online and physically while sharing catalog, inventory, pricing, taxes, and customer truth." },
    ],
    pricing: {
      title: "Simple pricing while you grow",
      description: "Start with a free plan and upgrade later when invoice volume, branches, users, and automation needs increase.",
      plans: [
        {
          name: "Free",
          price: "CHF 0",
          description: "For early setup and small teams validating their workflow.",
          features: ["Limited invoices per month", "Catalog and customers", "Basic inventory", "EN / DE / FR workspace"],
          cta: "Start Free",
        },
        {
          name: "Professional",
          price: "Later",
          description: "For teams running POS, ecommerce, and multi-branch operations.",
          features: ["Higher limits", "POS and ecommerce operations", "Advanced reports", "Approvals and automation"],
          cta: "Contact us",
        },
      ],
    },
    trust: {
      title: "Built for operational trust",
      points: ["Tenant isolation with Supabase RLS", "Ledger-based inventory history", "Snapshot-based issued documents", "Server-side workflow enforcement"],
    },
    cta: {
      title: "Start your free account",
      description: "Create a workspace, add your first products, and connect invoicing, POS, and ecommerce workflows when you are ready.",
      action: "Start Free",
    },
    footer: {
      product: "Product",
      contact: "Contact",
      legal: "Legal",
    },
  },
  de: {
    nav: {
      features: "Funktionen",
      pricing: "Preise",
      help: "Hilfe / Doku",
      login: "Login",
      signup: "Registrieren",
      dashboard: "Dashboard",
      logout: "Logout",
    },
    hero: {
      eyebrow: "Unified Commerce fuer wachsende Teams",
      title: "Ein System fuer Rechnungen, POS und Online-Verkauf",
      description:
        "Fuehren Sie Rechnungen, Ladenverkauf, Ecommerce-Bestellungen, Bestand, Kunden, Steuern, Zahlungen und Filialprozesse in einer Plattform.",
      primaryCta: "Kostenlos starten",
      secondaryCta: "Demo ansehen",
      proof: ["Rechnung + POS + Ecommerce", "Gemeinsame Bestandssicht", "EN / DE / FR bereit"],
    },
    pillars: [
      {
        title: "Rechnungen",
        description: "Erstellen Sie mehrsprachige Rechnungen, stellen Sie Dokumente aus, verfolgen Sie Zahlungen und bewahren Sie Snapshots.",
        features: ["Entwurf und Ausgabe", "Zahlungsverfolgung", "Vorlagen und Mahnungen"],
      },
      {
        title: "POS",
        description: "Verkaufen Sie an Filialterminals mit Kassensitzungen, Barcode-Workflows, Belegen und gemeinsamem Katalog.",
        features: ["Sitzungen oeffnen und schliessen", "Schnelle Produktsuche", "Belegfaehige Verkaeufe"],
      },
      {
        title: "eCommerce",
        description: "Veroeffentlichen Sie Produkte online und koordinieren Sie Bestellungen mit demselben Backend wie POS und Rechnungen.",
        features: ["Storefront-Katalog", "Checkout-Grundlagen", "Bestelllebenszyklus"],
      },
    ],
    features: [
      { title: "Gemeinsamer Bestand", description: "Ein Ledger steuert Bestand, Reservierungen, Transfers, Retouren und verfuegbaren Verkauf." },
      { title: "Mehrsprachig", description: "Admin, Dokumente, Storefronts und Hilfe unterstuetzen Englisch, Deutsch und Franzoesisch." },
      { title: "Anpassbare Vorlagen", description: "Dokumente und Belege sind fuer Marke und Sprache des Tenants vorbereitet." },
      { title: "Starke Auswertungen", description: "Verfolgen Sie Umsatz, Forderungen, Bestand, Steuern, Filialen und Omnichannel-Prozesse." },
      { title: "Flexible Preise und Steuern", description: "Nutzen Sie Preise, Rabatte, Kundenregeln, Steuerprofile und Aktionen." },
      { title: "Omnichannel-Operationen", description: "Fulfillment, Reservierungen, Transfers, Retouren, Freigaben und Benachrichtigungen bleiben verbunden." },
    ],
    workflow: {
      title: "Ein operativer Ablauf",
      description: "Produkte einmal anlegen, ueber jeden Kanal verkaufen und Kontext fuer Bestand, Kunden, Zahlungen und Reporting erhalten.",
      steps: ["Produkte anlegen", "Online oder im Laden verkaufen", "Bestand verfolgen", "Kunden verwalten", "Berichte erzeugen"],
    },
    useCases: [
      { title: "Retail mit POS", description: "Filialterminals, Belege, Tagessitzungen und Bestand aus einem Workspace steuern." },
      { title: "Dienstleister mit Rechnungen", description: "Mehrsprachige Rechnungen ausstellen, Zahlungen verfolgen und Kunden organisieren." },
      { title: "Hybrider Store", description: "Online und physisch verkaufen mit gemeinsamem Katalog, Bestand, Preisen, Steuern und Kunden." },
    ],
    pricing: {
      title: "Einfache Preise beim Wachstum",
      description: "Starten Sie kostenlos und upgraden Sie spaeter fuer mehr Volumen, Filialen, Benutzer und Automatisierung.",
      plans: [
        {
          name: "Free",
          price: "CHF 0",
          description: "Fuer fruehe Einrichtung und kleine Teams.",
          features: ["Limitierte Rechnungen pro Monat", "Katalog und Kunden", "Basisbestand", "EN / DE / FR Workspace"],
          cta: "Kostenlos starten",
        },
        {
          name: "Professional",
          price: "Spaeter",
          description: "Fuer Teams mit POS, Ecommerce und mehreren Filialen.",
          features: ["Hoehere Limits", "POS und Ecommerce", "Erweiterte Berichte", "Freigaben und Automatisierung"],
          cta: "Kontakt",
        },
      ],
    },
    trust: {
      title: "Fuer operative Sicherheit gebaut",
      points: ["Tenant-Isolation mit Supabase RLS", "Ledger-basierte Bestandshistorie", "Snapshot-basierte Dokumente", "Serverseitige Workflows"],
    },
    cta: {
      title: "Kostenloses Konto starten",
      description: "Workspace erstellen, erste Produkte anlegen und Rechnungen, POS und Ecommerce verbinden, wenn Sie bereit sind.",
      action: "Kostenlos starten",
    },
    footer: {
      product: "Produkt",
      contact: "Kontakt",
      legal: "Rechtliches",
    },
  },
  fr: {
    nav: {
      features: "Fonctionnalites",
      pricing: "Tarifs",
      help: "Aide / Docs",
      login: "Connexion",
      signup: "S'inscrire",
      dashboard: "Dashboard",
      logout: "Logout",
    },
    hero: {
      eyebrow: "Commerce unifie pour equipes en croissance",
      title: "Un seul systeme pour factures, POS et ventes en ligne",
      description:
        "Gerez factures, ventes en magasin, commandes ecommerce, stock, clients, taxes, paiements et operations de succursales depuis une plateforme.",
      primaryCta: "Commencer gratuitement",
      secondaryCta: "Voir la demo",
      proof: ["Facture + POS + Ecommerce", "Stock partage", "EN / DE / FR pret"],
    },
    pillars: [
      {
        title: "Facturation",
        description: "Creez des factures multilingues, emettez les documents, suivez les paiements et gardez les snapshots.",
        features: ["Brouillon et emission", "Suivi des paiements", "Modeles et relances"],
      },
      {
        title: "POS",
        description: "Vendez en succursale avec sessions de caisse, workflows code-barres, recus et catalogue partage.",
        features: ["Ouvrir et fermer les sessions", "Recherche rapide", "Ventes avec recu"],
      },
      {
        title: "eCommerce",
        description: "Publiez les produits en ligne et coordonnez les commandes avec le meme backend que POS et factures.",
        features: ["Catalogue storefront", "Fondations checkout", "Cycle de commande"],
      },
    ],
    features: [
      { title: "Stock partage", description: "Un ledger pilote stock, reservations, transferts, retours et disponible a la vente." },
      { title: "Multilingue", description: "Admin, documents, storefronts et aide prennent en charge anglais, allemand et francais." },
      { title: "Modeles personnalisables", description: "Documents et recus sont prepares pour la marque et la langue du tenant." },
      { title: "Reporting puissant", description: "Suivez ventes, creances, stock, taxes, succursales et operations omnicanales." },
      { title: "Prix et taxes flexibles", description: "Utilisez prix catalogue, remises, regles client, profils fiscaux et promotions." },
      { title: "Operations omnicanales", description: "Fulfillment, reservations, transferts, retours, validations et notifications restent connectes." },
    ],
    workflow: {
      title: "Un flux operationnel unique",
      description: "Ajoutez les produits une fois, vendez sur chaque canal et conservez le contexte stock, client, paiement et reporting.",
      steps: ["Ajouter les produits", "Vendre en ligne ou en magasin", "Suivre le stock", "Gerer les clients", "Generer les rapports"],
    },
    useCases: [
      { title: "Magasin retail avec POS", description: "Pilotez terminaux, recus, sessions journalieres et stock depuis un workspace." },
      { title: "Service avec facturation", description: "Emettez des factures multilingues, suivez les paiements et organisez les clients." },
      { title: "Boutique hybride", description: "Vendez en ligne et physiquement avec catalogue, stock, prix, taxes et clients partages." },
    ],
    pricing: {
      title: "Tarifs simples pendant la croissance",
      description: "Commencez gratuitement puis augmentez les limites, succursales, utilisateurs et automatisations plus tard.",
      plans: [
        {
          name: "Free",
          price: "CHF 0",
          description: "Pour configuration initiale et petites equipes.",
          features: ["Factures limitees par mois", "Catalogue et clients", "Stock de base", "Workspace EN / DE / FR"],
          cta: "Commencer gratuitement",
        },
        {
          name: "Professional",
          price: "Plus tard",
          description: "Pour equipes avec POS, ecommerce et operations multi-succursales.",
          features: ["Limites plus elevees", "POS et ecommerce", "Rapports avances", "Validations et automatisation"],
          cta: "Contact",
        },
      ],
    },
    trust: {
      title: "Construit pour la confiance operationnelle",
      points: ["Isolation tenant avec Supabase RLS", "Historique stock par ledger", "Documents emis par snapshot", "Workflows cote serveur"],
    },
    cta: {
      title: "Creez votre compte gratuit",
      description: "Creez un workspace, ajoutez vos premiers produits et connectez factures, POS et ecommerce quand vous etes pret.",
      action: "Commencer gratuitement",
    },
    footer: {
      product: "Produit",
      contact: "Contact",
      legal: "Legal",
    },
  },
};
