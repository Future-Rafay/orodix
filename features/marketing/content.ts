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
    preview: {
      rows: Array<{ label: string; status: string }>;
      stockLabel: string;
      stockHint: string;
    };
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
  help: {
    eyebrow: string;
    title: string;
    description: string;
    searchPlaceholder: string;
    search: string;
    related: string;
    overview: string;
    concepts: string;
    features: string;
    dataModel: string;
    mandatoryFields: string;
    optionalFields: string;
    bestPractices: string;
    commonMistakes: string;
  };
  footer: {
    product: string;
    contact: string;
    legal: string;
    privacy: string;
    terms: string;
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
      preview: {
        rows: [{ label: "Invoice issued", status: "Paid" }, { label: "POS sale completed", status: "Completed" }, { label: "Online order reserved", status: "Reserved" }, { label: "Transfer in transit", status: "Tracked" }],
        stockLabel: "Available to sell",
        stockHint: "On hand minus active reservations across channels.",
      },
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
    help: {
      eyebrow: "Help Center",
      title: "Operational documentation",
      description: "Search product guidance, workflows, mandatory fields, best practices and common mistakes.",
      searchPlaceholder: "Search documentation",
      search: "Search",
      related: "Related",
      overview: "Overview",
      concepts: "Key concepts",
      features: "Main features",
      dataModel: "Data model explanation",
      mandatoryFields: "Mandatory fields",
      optionalFields: "Optional fields",
      bestPractices: "Best practices",
      commonMistakes: "Common mistakes",
    },
    footer: {
      product: "Product",
      contact: "Contact",
      legal: "Legal",
      privacy: "Privacy",
      terms: "Terms",
    },
  },
  de: {
    nav: {
      features: "Funktionen",
      pricing: "Preise",
      help: "Hilfe / Doku",
      login: "Anmelden",
      signup: "Registrieren",
      dashboard: "Dashboard",
      logout: "Abmelden",
    },
    hero: {
      eyebrow: "Unified Commerce für wachsende Teams",
      title: "Ein System für Rechnungen, POS und Online-Verkauf",
      description:
        "Führen Sie Rechnungen, Ladenverkauf, Ecommerce-Bestellungen, Bestand, Kunden, Steuern, Zahlungen und Filialprozesse in einer Plattform.",
      primaryCta: "Kostenlos starten",
      secondaryCta: "Demo ansehen",
      proof: ["Rechnung + POS + Ecommerce", "Gemeinsame Bestandssicht", "EN / DE / FR bereit"],
      preview: {
        rows: [{ label: "Rechnung ausgestellt", status: "Bezahlt" }, { label: "POS-Verkauf abgeschlossen", status: "Erledigt" }, { label: "Onlinebestellung reserviert", status: "Reserviert" }, { label: "Transfer unterwegs", status: "Verfolgt" }],
        stockLabel: "Verfügbar zum Verkauf",
        stockHint: "Bestand minus aktive Reservierungen über alle Kanäle.",
      },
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
        features: ["Sitzungen öffnen und schliessen", "Schnelle Produktsuche", "Belegfähige Verkäufe"],
      },
      {
        title: "eCommerce",
        description: "Veröffentlichen Sie Produkte online und koordinieren Sie Bestellungen mit demselben Backend wie POS und Rechnungen.",
        features: ["Storefront-Katalog", "Checkout-Grundlagen", "Bestelllebenszyklus"],
      },
    ],
    features: [
      { title: "Gemeinsamer Bestand", description: "Ein Ledger steuert Bestand, Reservierungen, Transfers, Retouren und verfügbaren Verkauf." },
      { title: "Mehrsprachig", description: "Admin, Dokumente, Storefronts und Hilfe unterstützen Englisch, Deutsch und Französisch." },
      { title: "Anpassbare Vorlagen", description: "Dokumente und Belege sind für Marke und Sprache des Tenants vorbereitet." },
      { title: "Starke Auswertungen", description: "Verfolgen Sie Umsatz, Forderungen, Bestand, Steuern, Filialen und Omnichannel-Prozesse." },
      { title: "Flexible Preise und Steuern", description: "Nutzen Sie Preise, Rabatte, Kundenregeln, Steuerprofile und Aktionen." },
      { title: "Omnichannel-Operationen", description: "Fulfillment, Reservierungen, Transfers, Retouren, Freigaben und Benachrichtigungen bleiben verbunden." },
    ],
    workflow: {
      title: "Ein operativer Ablauf",
      description: "Produkte einmal anlegen, über jeden Kanal verkaufen und Kontext für Bestand, Kunden, Zahlungen und Reporting erhalten.",
      steps: ["Produkte anlegen", "Online oder im Laden verkaufen", "Bestand verfolgen", "Kunden verwalten", "Berichte erzeugen"],
    },
    useCases: [
      { title: "Retail mit POS", description: "Filialterminals, Belege, Tagessitzungen und Bestand aus einem Workspace steuern." },
      { title: "Dienstleister mit Rechnungen", description: "Mehrsprachige Rechnungen ausstellen, Zahlungen verfolgen und Kunden organisieren." },
      { title: "Hybrider Store", description: "Online und physisch verkaufen mit gemeinsamem Katalog, Bestand, Preisen, Steuern und Kunden." },
    ],
    pricing: {
      title: "Einfache Preise beim Wachstum",
      description: "Starten Sie kostenlos und upgraden Sie später für mehr Volumen, Filialen, Benutzer und Automatisierung.",
      plans: [
        {
          name: "Free",
          price: "CHF 0",
          description: "Für frühe Einrichtung und kleine Teams.",
          features: ["Limitierte Rechnungen pro Monat", "Katalog und Kunden", "Basisbestand", "EN / DE / FR Workspace"],
          cta: "Kostenlos starten",
        },
        {
          name: "Professional",
          price: "Später",
          description: "Für Teams mit POS, Ecommerce und mehreren Filialen.",
          features: ["Höhere Limits", "POS und Ecommerce", "Erweiterte Berichte", "Freigaben und Automatisierung"],
          cta: "Kontakt",
        },
      ],
    },
    trust: {
      title: "Für operative Sicherheit gebaut",
      points: ["Tenant-Isolation mit Supabase RLS", "Ledger-basierte Bestandshistorie", "Snapshot-basierte Dokumente", "Serverseitige Workflows"],
    },
    cta: {
      title: "Kostenloses Konto starten",
      description: "Workspace erstellen, erste Produkte anlegen und Rechnungen, POS und Ecommerce verbinden, wenn Sie bereit sind.",
      action: "Kostenlos starten",
    },
    help: {
      eyebrow: "Hilfecenter",
      title: "Betriebsdokumentation",
      description: "Durchsuchen Sie Produkthilfe, Abläufe, Pflichtfelder, Best Practices und häufige Fehler.",
      searchPlaceholder: "Dokumentation durchsuchen",
      search: "Suchen",
      related: "Verwandt",
      overview: "Überblick",
      concepts: "Wichtige Begriffe",
      features: "Hauptfunktionen",
      dataModel: "Erklärung des Datenmodells",
      mandatoryFields: "Pflichtfelder",
      optionalFields: "Optionale Felder",
      bestPractices: "Best Practices",
      commonMistakes: "Häufige Fehler",
    },
    footer: {
      product: "Produkt",
      contact: "Kontakt",
      legal: "Rechtliches",
      privacy: "Datenschutz",
      terms: "AGB",
    },
  },
  fr: {
    nav: {
      features: "Fonctionnalités",
      pricing: "Tarifs",
      help: "Aide / Docs",
      login: "Connexion",
      signup: "S'inscrire",
      dashboard: "Tableau de bord",
      logout: "Déconnexion",
    },
    hero: {
      eyebrow: "Commerce unifié pour équipes en croissance",
      title: "Un seul système pour factures, POS et ventes en ligne",
      description:
        "Gérez factures, ventes en magasin, commandes ecommerce, stock, clients, taxes, paiements et opérations de succursales depuis une plateforme.",
      primaryCta: "Commencer gratuitement",
      secondaryCta: "Voir la démo",
      proof: ["Facture + POS + Ecommerce", "Stock partagé", "EN / DE / FR prêt"],
      preview: {
        rows: [{ label: "Facture émise", status: "Payée" }, { label: "Vente POS terminée", status: "Terminée" }, { label: "Commande en ligne réservée", status: "Réservée" }, { label: "Transfert en cours", status: "Suivi" }],
        stockLabel: "Disponible à la vente",
        stockHint: "Stock disponible moins les réservations actives sur tous les canaux.",
      },
    },
    pillars: [
      {
        title: "Facturation",
        description: "Créez des factures multilingues, émettez les documents, suivez les paiements et gardez les snapshots.",
        features: ["Brouillon et émission", "Suivi des paiements", "Modèles et relances"],
      },
      {
        title: "POS",
        description: "Vendez en succursale avec sessions de caisse, workflows code-barres, reçus et catalogue partagé.",
        features: ["Ouvrir et fermer les sessions", "Recherche rapide", "Ventes avec reçu"],
      },
      {
        title: "eCommerce",
        description: "Publiez les produits en ligne et coordonnez les commandes avec le même backend que POS et factures.",
        features: ["Catalogue storefront", "Fondations checkout", "Cycle de commande"],
      },
    ],
    features: [
      { title: "Stock partagé", description: "Un ledger pilote stock, reservations, transferts, retours et disponible à la vente." },
      { title: "Multilingue", description: "Admin, documents, storefronts et aide prennent en charge anglais, allemand et français." },
      { title: "Modèles personnalisables", description: "Documents et reçus sont préparés pour la marque et la langue du tenant." },
      { title: "Reporting puissant", description: "Suivez ventes, créances, stock, taxes, succursales et opérations omnicanales." },
      { title: "Prix et taxes flexibles", description: "Utilisez prix catalogue, remises, règles client, profils fiscaux et promotions." },
      { title: "Opérations omnicanales", description: "Fulfillment, reservations, transferts, retours, validations et notifications restent connectes." },
    ],
    workflow: {
      title: "Un flux opérationnel unique",
      description: "Ajoutez les produits une fois, vendez sur chaque canal et conservez le contexte stock, client, paiement et reporting.",
      steps: ["Ajouter les produits", "Vendre en ligne ou en magasin", "Suivre le stock", "Gérer les clients", "Générer les rapports"],
    },
    useCases: [
      { title: "Magasin retail avec POS", description: "Pilotez terminaux, reçus, sessions journalières et stock depuis un workspace." },
      { title: "Service avec facturation", description: "Émettez des factures multilingues, suivez les paiements et organisez les clients." },
      { title: "Boutique hybride", description: "Vendez en ligne et physiquement avec catalogue, stock, prix, taxes et clients partagés." },
    ],
    pricing: {
      title: "Tarifs simples pendant la croissance",
      description: "Commencez gratuitement puis augmentez les limites, succursales, utilisateurs et automatisations plus tard.",
      plans: [
        {
          name: "Free",
          price: "CHF 0",
          description: "Pour configuration initiale et petites équipes.",
          features: ["Factures limitées par mois", "Catalogue et clients", "Stock de base", "Workspace EN / DE / FR"],
          cta: "Commencer gratuitement",
        },
        {
          name: "Professional",
          price: "Plus tard",
          description: "Pour équipes avec POS, ecommerce et opérations multi-succursales.",
          features: ["Limites plus élevées", "POS et ecommerce", "Rapports avancés", "Validations et automatisation"],
          cta: "Contact",
        },
      ],
    },
    trust: {
      title: "Construit pour la confiance opérationnelle",
      points: ["Isolation tenant avec Supabase RLS", "Historique stock par ledger", "Documents émis par snapshot", "Workflows côté serveur"],
    },
    cta: {
      title: "Créez votre compte gratuit",
      description: "Créez un workspace, ajoutez vos premiers produits et connectez factures, POS et ecommerce quand vous êtes prêt.",
      action: "Commencer gratuitement",
    },
    help: {
      eyebrow: "Centre d'aide",
      title: "Documentation opérationnelle",
      description: "Recherchez l'aide produit, les processus, les champs obligatoires, les bonnes pratiques et les erreurs fréquentes.",
      searchPlaceholder: "Rechercher dans la documentation",
      search: "Rechercher",
      related: "Associés",
      overview: "Vue d'ensemble",
      concepts: "Concepts clés",
      features: "Fonctionnalités principales",
      dataModel: "Explication du modèle de données",
      mandatoryFields: "Champs obligatoires",
      optionalFields: "Champs facultatifs",
      bestPractices: "Bonnes pratiques",
      commonMistakes: "Erreurs fréquentes",
    },
    footer: {
      product: "Produit",
      contact: "Contact",
      legal: "Légal",
      privacy: "Confidentialité",
      terms: "Conditions",
    },
  },
};
