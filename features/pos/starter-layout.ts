import type {
  PosDashboardLayoutRecord,
  PosDashboardLayoutSchema,
} from "@/features/pos/types";

export const starterPosLayoutSchema: PosDashboardLayoutSchema = {
  version: 1,
  defaultScreenId: "main",
  settings: {
    tabMode: "top",
    defaultScreenId: "main",
    tileDensity: "comfortable",
    showSearchAlways: true,
    showBarcodeInputAlways: true,
  },
  tabs: [
    {
      id: "tab-main",
      label: { en: "Main", de: "Haupt", fr: "Principal" },
      icon: "home",
      targetScreenId: "main",
      sortOrder: 1,
    },
    {
      id: "tab-categories",
      label: { en: "Categories", de: "Kategorien", fr: "Categories" },
      icon: "folder",
      targetScreenId: "categories",
      sortOrder: 2,
    },
    {
      id: "tab-payments",
      label: { en: "Payments", de: "Zahlungen", fr: "Paiements" },
      icon: "credit-card",
      targetScreenId: "payments",
      sortOrder: 3,
    },
    {
      id: "tab-manager",
      label: { en: "Manager", de: "Manager", fr: "Gestion" },
      icon: "shield",
      targetScreenId: "manager",
      sortOrder: 4,
    },
  ],
  screens: [
    {
      id: "main",
      label: { en: "Main", de: "Haupt", fr: "Principal" },
      defaultColumns: 4,
      regions: [
        {
          id: "main-grid",
          type: "tile_grid",
          columns: 4,
          tileGroups: [
            {
              id: "quick-products",
              label: {
                en: "Quick Products",
                de: "Schnellprodukte",
                fr: "Produits rapides",
              },
              tiles: [
                {
                  id: "smart-favorites",
                  tileType: "action",
                  label: {
                    en: "Favorites",
                    de: "Favoriten",
                    fr: "Favoris",
                  },
                  size: "medium",
                  actionKey: "open_smart_group",
                  smartGroup: "favorites",
                  actionPayload: { smartGroup: "favorites" },
                  colorToken: "amber",
                },
                {
                  id: "smart-daily-specials",
                  tileType: "action",
                  label: {
                    en: "Daily Specials",
                    de: "Tagesangebote",
                    fr: "Offres du jour",
                  },
                  size: "medium",
                  actionKey: "open_smart_group",
                  smartGroup: "daily_specials",
                  actionPayload: { smartGroup: "daily_specials" },
                  colorToken: "rose",
                },
                {
                  id: "smart-fast-moving",
                  tileType: "action",
                  label: {
                    en: "Fast Moving",
                    de: "Schnelldreher",
                    fr: "Meilleures ventes",
                  },
                  size: "medium",
                  actionKey: "open_smart_group",
                  smartGroup: "fast_moving",
                  actionPayload: { smartGroup: "fast_moving" },
                  colorToken: "emerald",
                },
                {
                  id: "smart-recently-added",
                  tileType: "action",
                  label: {
                    en: "Recently Added",
                    de: "Neu hinzugefuegt",
                    fr: "Ajouts recents",
                  },
                  size: "medium",
                  actionKey: "open_smart_group",
                  smartGroup: "recently_added",
                  actionPayload: { smartGroup: "recently_added" },
                  colorToken: "blue",
                },
              ],
            },
            {
              id: "main-categories",
              label: {
                en: "Categories",
                de: "Kategorien",
                fr: "Categories",
              },
              tiles: [
                {
                  id: "go-categories",
                  tileType: "navigation",
                  label: {
                    en: "Browse categories",
                    de: "Kategorien durchsuchen",
                    fr: "Parcourir les categories",
                  },
                  size: "wide",
                  targetScreenId: "categories",
                  colorToken: "slate",
                },
              ],
            },
            {
              id: "common-actions",
              label: {
                en: "Common Actions",
                de: "Haufige Aktionen",
                fr: "Actions courantes",
              },
              tiles: [
                {
                  id: "action-search",
                  tileType: "action",
                  label: { en: "Search", de: "Suchen", fr: "Recherche" },
                  size: "medium",
                  actionKey: "search",
                  colorToken: "slate",
                },
                {
                  id: "action-hold",
                  tileType: "action",
                  label: {
                    en: "Hold Sale",
                    de: "Verkauf parken",
                    fr: "Mettre en attente",
                  },
                  size: "medium",
                  actionKey: "hold_sale",
                  colorToken: "amber",
                },
                {
                  id: "action-clear",
                  tileType: "action",
                  label: {
                    en: "Clear Cart",
                    de: "Warenkorb leeren",
                    fr: "Vider le panier",
                  },
                  size: "medium",
                  actionKey: "clear_cart",
                  colorToken: "rose",
                },
                {
                  id: "action-pay",
                  tileType: "payment",
                  label: { en: "Pay", de: "Zahlen", fr: "Payer" },
                  size: "medium",
                  actionKey: "pay",
                  colorToken: "emerald",
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "categories",
      label: { en: "Categories", de: "Kategorien", fr: "Categories" },
      defaultColumns: 4,
      regions: [
        {
          id: "category-grid",
          type: "tile_grid",
          columns: 4,
          tileGroups: [
            {
              id: "category-shortcuts",
              label: {
                en: "Category Shortcuts",
                de: "Kategorie-Verknupfungen",
                fr: "Raccourcis categories",
              },
              tiles: [],
            },
          ],
        },
      ],
    },
    {
      id: "payments",
      label: { en: "Payments", de: "Zahlungen", fr: "Paiements" },
      defaultColumns: 3,
      regions: [
        {
          id: "payment-grid",
          type: "tile_grid",
          columns: 3,
          tileGroups: [
            {
              id: "payment-actions",
              label: {
                en: "Payment Methods",
                de: "Zahlungsarten",
                fr: "Modes de paiement",
              },
              tiles: [
                {
                  id: "payment-cash",
                  tileType: "payment",
                  label: { en: "Cash", de: "Bar", fr: "Especes" },
                  size: "medium",
                  actionKey: "pay",
                  actionPayload: { method: "cash" },
                },
                {
                  id: "payment-card",
                  tileType: "payment",
                  label: { en: "Card", de: "Karte", fr: "Carte" },
                  size: "medium",
                  actionKey: "pay",
                  actionPayload: { method: "card" },
                },
                {
                  id: "payment-mobile",
                  tileType: "payment",
                  label: {
                    en: "Mobile Payment",
                    de: "Mobile Zahlung",
                    fr: "Paiement mobile",
                  },
                  size: "medium",
                  actionKey: "pay",
                  actionPayload: { method: "mobile_payment" },
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "manager",
      label: { en: "Manager", de: "Manager", fr: "Gestion" },
      defaultColumns: 3,
      regions: [
        {
          id: "manager-grid",
          type: "tile_grid",
          columns: 3,
          tileGroups: [
            {
              id: "manager-actions",
              label: {
                en: "Manager Actions",
                de: "Manager-Aktionen",
                fr: "Actions gestion",
              },
              tiles: [
                {
                  id: "manager-open-drawer",
                  tileType: "action",
                  label: {
                    en: "Open Drawer",
                    de: "Kassenschublade offnen",
                    fr: "Ouvrir le tiroir",
                  },
                  size: "medium",
                  actionKey: "open_drawer",
                  requiredPermission: "open_cash_drawer_manual",
                },
                {
                  id: "manager-reprint",
                  tileType: "action",
                  label: {
                    en: "Reprint Last Receipt",
                    de: "Letzten Bon erneut drucken",
                    fr: "Reimprimer le dernier ticket",
                  },
                  size: "medium",
                  actionKey: "reprint_receipt",
                  requiredPermission: "reprint_receipt",
                },
                {
                  id: "manager-close-session",
                  tileType: "action",
                  label: {
                    en: "Close Session",
                    de: "Sitzung schliessen",
                    fr: "Fermer la session",
                  },
                  size: "medium",
                  actionKey: "close_session",
                  requiredPermission: "close_register_session",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

export function createStarterPosLayoutSchema(): PosDashboardLayoutSchema {
  return structuredClone(starterPosLayoutSchema);
}

export function buildStarterPosLayoutRecord(
  tenantId: string,
): PosDashboardLayoutRecord {
  return {
    id: "system-starter-pos-layout",
    tenant_id: tenantId,
    branch_id: null,
    terminal_id: null,
    name: "Starter POS layout",
    is_default: true,
    layout_schema: createStarterPosLayoutSchema(),
    status: "published",
    version: 1,
    published_version: 1,
    scope_type: "tenant",
    published_at: null,
    published_by: null,
    is_active: true,
    created_by: null,
    created_at: "1970-01-01T00:00:00.000Z",
    updated_at: "1970-01-01T00:00:00.000Z",
  };
}
