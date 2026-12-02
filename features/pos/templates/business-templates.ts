import type {
  PosDashboardLayoutSchema,
  PosDashboardTile,
  PosDashboardTileLabel,
} from "@/features/pos/types";

export type PosBusinessTemplateKey = string;

export type PosBusinessTemplateCategory = {
  code: string;
  label: PosDashboardTileLabel;
  visual: {
    backgroundColor: string;
    textColor: string;
    icon?: string;
  };
  subcategories?: PosBusinessTemplateCategory[];
};

export type PosBusinessTemplateProductGroup = {
  code: string;
  name: string;
};

export type PosBusinessTemplateHall = {
  code: string;
  name: string;
  sortOrder: number;
  tables: Array<{
    tableNumber: string;
    displayName: string;
    seats: number;
    xPosition: number;
    yPosition: number;
    shape?: "rectangle" | "round";
  }>;
};

export type PosBusinessTemplateLayoutDefinition = {
  name: string;
  tabs: Array<{
    id: string;
    label: PosDashboardTileLabel;
    icon?: string;
    targetScreenId: string;
    sortOrder: number;
  }>;
  screens: Array<{
    id: string;
    label: PosDashboardTileLabel;
    columns: number;
    categoryCodes?: string[];
    actions?: Array<{
      id: string;
      label: PosDashboardTileLabel;
      actionKey: string;
      tileType?: "action" | "payment";
      colorToken?: string;
      requiredPermission?: PosDashboardTile["requiredPermission"];
    }>;
    infoTiles?: Array<{
      id: string;
      label: PosDashboardTileLabel;
      icon?: string;
      colorToken?: string;
    }>;
    smartGroups?: Array<{
      id: string;
      label: PosDashboardTileLabel;
      smartGroup: "favorites" | "daily_specials" | "fast_moving" | "recently_added";
      icon?: string;
      backgroundColor: string;
      textColor?: string;
    }>;
  }>;
};

export type PosBusinessTemplate = {
  templateKey: PosBusinessTemplateKey;
  name: PosDashboardTileLabel;
  description: PosDashboardTileLabel;
  categories: PosBusinessTemplateCategory[];
  productGroups: PosBusinessTemplateProductGroup[];
  posLayout: PosBusinessTemplateLayoutDefinition;
  restaurantHalls?: PosBusinessTemplateHall[];
};

const label = (en: string, de: string, fr: string): PosDashboardTileLabel => ({
  en,
  de,
  fr,
});

const color = (
  backgroundColor: string,
  textColor = "#ffffff",
  icon?: string,
): PosBusinessTemplateCategory["visual"] => ({
  backgroundColor,
  textColor,
  icon,
});

function category(
  code: string,
  name: PosDashboardTileLabel,
  visual: PosBusinessTemplateCategory["visual"],
): PosBusinessTemplateCategory {
  return { code, label: name, visual };
}

function tables(
  prefix: "Table" | "Counter",
  count: number,
  seats: number,
  startX: number,
  startY: number,
): PosBusinessTemplateHall["tables"] {
  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / 4);
    const col = index % 4;
    const number = String(index + 1);
    return {
      tableNumber: number,
      displayName: `${prefix} ${number}`,
      seats,
      xPosition: startX + col * 120,
      yPosition: startY + row * 100,
      shape: "rectangle",
    };
  });
}

export const restaurantTemplate: PosBusinessTemplate = {
  templateKey: "restaurant-cafe",
  name: label("Restaurant / Cafe", "Restaurant / Cafe", "Restaurant / cafe"),
  description: label(
    "Menu categories, restaurant POS tabs, manager actions, and starter halls with tables.",
    "Menukategorien, Restaurant-POS-Tabs, Manager-Aktionen und erste Saele mit Tischen.",
    "Categories de menu, onglets POS restaurant, actions de gestion et salles avec tables.",
  ),
  categories: [
    category("REST_STARTERS", label("Starters", "Vorspeisen", "Entrees"), color("#2563eb", "#ffffff", "utensils")),
    category("REST_MAIN_COURSE", label("Main Course", "Hauptgerichte", "Plats principaux"), color("#7c2d12", "#ffffff", "chef-hat")),
    category("REST_VEG", label("Vegetarian Menu", "Vegetarisches Menu", "Menu vegetarien"), color("#16a34a", "#ffffff", "leaf")),
    category("REST_VEGAN", label("Vegan Menu", "Veganes Menu", "Menu vegetal"), color("#15803d", "#ffffff", "sprout")),
    category("REST_LAMB", label("Lamb Menu", "Lammgerichte", "Menu agneau"), color("#92400e", "#ffffff", "utensils")),
    category("REST_CHICKEN", label("Chicken Menu", "Pouletgerichte", "Menu poulet"), color("#b45309", "#ffffff", "utensils")),
    category("REST_FISH", label("Fish Menu", "Fischgerichte", "Menu poisson"), color("#0284c7", "#ffffff", "fish")),
    category("REST_BBQ", label("BBQ / Grill", "BBQ / Grill", "BBQ / Grill"), color("#991b1b", "#ffffff", "flame")),
    category("REST_RICE", label("Rice Dishes", "Reisgerichte", "Plats de riz"), color("#ca8a04", "#111827", "wheat")),
    category("REST_PASTA", label("Pasta / Noodles", "Pasta / Nudeln", "Pates / Nouilles"), color("#d97706", "#111827", "wheat")),
    category("REST_BURGERS", label("Burgers / Sandwiches", "Burger / Sandwiches", "Burgers / Sandwichs"), color("#c2410c", "#ffffff", "sandwich")),
    category("REST_SALADS", label("Salads", "Salate", "Salades"), color("#22c55e", "#0f172a", "salad")),
    category("REST_SOUPS", label("Soups", "Suppen", "Soupes"), color("#f97316", "#111827", "soup")),
    category("REST_SIDES", label("Side Dishes", "Beilagen", "Accompagnements"), color("#84cc16", "#111827", "plus")),
    category("REST_KIDS", label("Kids Menu", "Kindermenu", "Menu enfant"), color("#f59e0b", "#111827", "smile")),
    category("REST_DESSERTS", label("Desserts", "Desserts", "Desserts"), color("#9333ea", "#ffffff", "cake-slice")),
    category("REST_ICE_CREAM", label("Ice Creams", "Glace", "Glaces"), color("#db2777", "#ffffff", "ice-cream")),
    category("REST_SOFT_DRINKS", label("Soft Drinks", "Softdrinks", "Boissons sans alcool"), color("#0ea5e9", "#ffffff", "cup-soda")),
    category("REST_HOT_DRINKS", label("Hot Drinks", "Heissgetraenke", "Boissons chaudes"), color("#92400e", "#ffffff", "coffee")),
    category("REST_JUICES", label("Juices", "Saefte", "Jus"), color("#ea580c", "#ffffff", "glass-water")),
    category("REST_ALCOHOL", label("Alcohol", "Alkohol", "Alcool"), color("#7f1d1d", "#ffffff", "wine")),
    category("REST_BREAKFAST", label("Breakfast", "Fruehstueck", "Petit-dejeuner"), color("#facc15", "#111827", "sun")),
    category("REST_DAILY_SPECIALS", label("Daily Specials", "Tagesangebote", "Suggestions du jour"), color("#be123c", "#ffffff", "star")),
  ],
  productGroups: [
    { code: "REST_FAST_MOVING", name: "Fast Moving" },
    { code: "REST_DAILY_SPECIALS", name: "Daily Specials" },
    { code: "REST_DRINKS", name: "Drinks" },
    { code: "REST_DESSERTS", name: "Desserts" },
    { code: "REST_TAKEAWAY_FAVORITES", name: "Takeaway Favorites" },
  ],
  posLayout: {
    name: "Restaurant / Cafe POS template",
    tabs: [
      { id: "tab-main", label: label("Main", "Haupt", "Principal"), icon: "home", targetScreenId: "main", sortOrder: 1 },
      { id: "tab-food", label: label("Food", "Speisen", "Plats"), icon: "utensils", targetScreenId: "food", sortOrder: 2 },
      { id: "tab-drinks", label: label("Drinks", "Getraenke", "Boissons"), icon: "cup-soda", targetScreenId: "drinks", sortOrder: 3 },
      { id: "tab-desserts", label: label("Desserts", "Desserts", "Desserts"), icon: "cake-slice", targetScreenId: "desserts", sortOrder: 4 },
      { id: "tab-tables", label: label("Tables", "Tische", "Tables"), icon: "layout-grid", targetScreenId: "tables", sortOrder: 5 },
      { id: "tab-manager", label: label("Manager", "Manager", "Gestion"), icon: "shield", targetScreenId: "manager", sortOrder: 6 },
    ],
    screens: [
      {
        id: "main",
        label: label("Main", "Haupt", "Principal"),
        columns: 4,
        categoryCodes: ["REST_STARTERS", "REST_MAIN_COURSE", "REST_BBQ", "REST_DAILY_SPECIALS", "REST_SOFT_DRINKS"],
        actions: [
          { id: "pay", label: label("Pay", "Zahlen", "Payer"), actionKey: "pay", tileType: "payment", colorToken: "emerald" },
          { id: "hold-sale", label: label("Hold Sale", "Verkauf parken", "Mettre en attente"), actionKey: "hold_sale", colorToken: "amber" },
        ],
        smartGroups: [
          { id: "favorite-products", label: label("Favorite Products", "Favoriten", "Produits favoris"), smartGroup: "favorites", icon: "star", backgroundColor: "#4f46e5" },
          { id: "fast-moving", label: label("Fast Moving", "Schnelldreher", "Meilleures ventes"), smartGroup: "fast_moving", icon: "zap", backgroundColor: "#0f766e" },
          { id: "recently-added", label: label("Recently Added", "Neu hinzugefuegt", "Ajouts recents"), smartGroup: "recently_added", icon: "sparkles", backgroundColor: "#2563eb" },
        ],
      },
      { id: "food", label: label("Food", "Speisen", "Plats"), columns: 4, categoryCodes: ["REST_VEG", "REST_VEGAN", "REST_LAMB", "REST_CHICKEN", "REST_FISH", "REST_RICE", "REST_PASTA", "REST_KIDS"] },
      { id: "drinks", label: label("Drinks", "Getraenke", "Boissons"), columns: 4, categoryCodes: ["REST_SOFT_DRINKS", "REST_HOT_DRINKS", "REST_JUICES", "REST_ALCOHOL"] },
      { id: "desserts", label: label("Desserts", "Desserts", "Desserts"), columns: 4, categoryCodes: ["REST_DESSERTS", "REST_ICE_CREAM"] },
      {
        id: "tables",
        label: label("Tables", "Tische", "Tables"),
        columns: 3,
        infoTiles: [
          { id: "hall-overview", label: label("Hall overview", "Saaluebersicht", "Vue des salles"), icon: "layout-dashboard", colorToken: "slate" },
          { id: "table-selection", label: label("Table selection", "Tischauswahl", "Selection de table"), icon: "table", colorToken: "cyan" },
        ],
      },
      {
        id: "manager",
        label: label("Manager", "Manager", "Gestion"),
        columns: 3,
        actions: [
          { id: "open-drawer", label: label("Open Drawer", "Kassenschublade oeffnen", "Ouvrir le tiroir"), actionKey: "open_drawer", requiredPermission: "open_cash_drawer_manual" },
          { id: "reprint-receipt", label: label("Reprint Receipt", "Bon erneut drucken", "Reimprimer le ticket"), actionKey: "reprint_receipt", requiredPermission: "reprint_receipt" },
          { id: "close-register", label: label("Close Register", "Kasse schliessen", "Fermer la caisse"), actionKey: "close_session", requiredPermission: "close_register_session" },
          { id: "sales-history", label: label("Sales History", "Verkaufsverlauf", "Historique des ventes"), actionKey: "sales_history", requiredPermission: "view_shift_report" },
        ],
      },
    ],
  },
  restaurantHalls: [
    { code: "MAIN_HALL", name: "Main Hall", sortOrder: 1, tables: tables("Table", 12, 4, 40, 40) },
    { code: "FAMILY_HALL", name: "Family Hall", sortOrder: 2, tables: tables("Table", 6, 6, 40, 40) },
    { code: "OUTDOOR_TERRACE", name: "Outdoor / Terrace", sortOrder: 3, tables: tables("Table", 8, 4, 40, 40) },
    { code: "TAKEAWAY_COUNTER", name: "Takeaway Counter", sortOrder: 4, tables: tables("Counter", 3, 1, 40, 40) },
  ],
};

export const groceryTemplate: PosBusinessTemplate = {
  templateKey: "grocery-supermarket",
  name: label("Grocery / Supermarket", "Lebensmittel / Supermarkt", "Epicerie / Supermarche"),
  description: label(
    "Fresh, grocery, drinks, household categories, product groups, and a ready POS dashboard.",
    "Frische-, Lebensmittel-, Getraenke- und Haushaltskategorien mit Gruppen und POS-Dashboard.",
    "Categories frais, epicerie, boissons et maison avec groupes et tableau POS.",
  ),
  categories: [
    category("GROC_VEGETABLES", label("Vegetables", "Gemuese", "Legumes"), color("#16a34a", "#ffffff", "carrot")),
    category("GROC_FRUITS", label("Fruits", "Fruechte", "Fruits"), color("#ef4444", "#ffffff", "apple")),
    category("GROC_LENTILS", label("Lentils", "Linsen", "Lentilles"), color("#a16207", "#ffffff", "beans")),
    category("GROC_RICE", label("Rice", "Reis", "Riz"), color("#ca8a04", "#111827", "wheat")),
    category("GROC_FLOUR_GRAINS", label("Flour & Grains", "Mehl & Getreide", "Farine & cereales"), color("#d97706", "#111827", "wheat")),
    category("GROC_SPICES", label("Spices", "Gewuerze", "Epices"), color("#dc2626", "#ffffff", "pepper")),
    category("GROC_DAIRY", label("Milk & Dairy", "Milch & Milchprodukte", "Lait & produits laitiers"), color("#2563eb", "#ffffff", "milk")),
    category("GROC_OIL_GHEE", label("Oil & Ghee", "Oel & Ghee", "Huile & ghee"), color("#f59e0b", "#111827", "droplet")),
    category("GROC_CANNED", label("Tin Packs / Canned Food", "Konserven", "Conserves"), color("#64748b", "#ffffff", "package")),
    category("GROC_JUICES", label("Juices", "Saefte", "Jus"), color("#ea580c", "#ffffff", "glass-water")),
    category("GROC_JAM_JELLY", label("Jam & Jelly", "Konfituere & Gelee", "Confiture & gelee"), color("#db2777", "#ffffff", "jar")),
    category("GROC_BREAD", label("Bread", "Brot", "Pain"), color("#b45309", "#ffffff", "croissant")),
    category("GROC_FRESH_BAKED", label("Fresh Baked", "Frisch gebacken", "Frais du four"), color("#c2410c", "#ffffff", "cake-slice")),
    category("GROC_FRIDGE", label("Fridge Items", "Kuehlwaren", "Produits refrigeres"), color("#0ea5e9", "#ffffff", "snowflake")),
    category("GROC_FROZEN", label("Frozen Items", "Tiefkuehlwaren", "Surgeles"), color("#06b6d4", "#0f172a", "snowflake")),
    category("GROC_SNACKS", label("Snacks", "Snacks", "Snacks"), color("#f97316", "#111827", "cookie")),
    category("GROC_BISCUITS", label("Biscuits & Cookies", "Biscuits & Kekse", "Biscuits & cookies"), color("#92400e", "#ffffff", "cookie")),
    category("GROC_TEA_COFFEE", label("Tea & Coffee", "Tee & Kaffee", "The & cafe"), color("#78350f", "#ffffff", "coffee")),
    category("GROC_SUGAR", label("Sugar & Sweeteners", "Zucker & Suessstoffe", "Sucre & edulcorants"), color("#e879f9", "#111827", "sparkles")),
    category("GROC_SAUCES_PICKLES", label("Sauces & Pickles", "Saucen & Pickles", "Sauces & pickles"), color("#be123c", "#ffffff", "bottle")),
    category("GROC_CLEANING", label("Cleaning Products", "Reinigungsprodukte", "Produits de nettoyage"), color("#0891b2", "#ffffff", "spray-can")),
    category("GROC_HOUSEHOLD", label("Household Items", "Haushaltswaren", "Articles menagers"), color("#475569", "#ffffff", "home")),
    category("GROC_PERSONAL_CARE", label("Personal Care", "Koerperpflege", "Soins personnels"), color("#7c3aed", "#ffffff", "heart")),
    category("GROC_BABY", label("Baby Products", "Babyprodukte", "Produits bebe"), color("#f472b6", "#111827", "baby")),
    category("GROC_PET_FOOD", label("Pet Food", "Tiernahrung", "Nourriture animaux"), color("#65a30d", "#ffffff", "paw-print")),
  ],
  productGroups: [
    { code: "GROC_FAST_MOVING", name: "Fast Moving" },
    { code: "GROC_DAILY_ESSENTIALS", name: "Daily Essentials" },
    { code: "GROC_FRESH_ITEMS", name: "Fresh Items" },
    { code: "GROC_FRIDGE_FROZEN", name: "Fridge & Frozen" },
    { code: "GROC_HOUSEHOLD", name: "Household" },
  ],
  posLayout: {
    name: "Grocery / Supermarket POS template",
    tabs: [
      { id: "tab-main", label: label("Main", "Haupt", "Principal"), icon: "home", targetScreenId: "main", sortOrder: 1 },
      { id: "tab-fresh", label: label("Fresh", "Frisch", "Frais"), icon: "leaf", targetScreenId: "fresh", sortOrder: 2 },
      { id: "tab-grocery", label: label("Grocery", "Lebensmittel", "Epicerie"), icon: "shopping-basket", targetScreenId: "grocery", sortOrder: 3 },
      { id: "tab-drinks", label: label("Drinks", "Getraenke", "Boissons"), icon: "cup-soda", targetScreenId: "drinks", sortOrder: 4 },
      { id: "tab-household", label: label("Household", "Haushalt", "Maison"), icon: "home", targetScreenId: "household", sortOrder: 5 },
      { id: "tab-manager", label: label("Manager", "Manager", "Gestion"), icon: "shield", targetScreenId: "manager", sortOrder: 6 },
    ],
    screens: [
      {
        id: "main",
        label: label("Main", "Haupt", "Principal"),
        columns: 4,
        categoryCodes: ["GROC_VEGETABLES", "GROC_FRUITS", "GROC_DAIRY", "GROC_BREAD", "GROC_SNACKS"],
        actions: [
          { id: "pay", label: label("Pay", "Zahlen", "Payer"), actionKey: "pay", tileType: "payment", colorToken: "emerald" },
          { id: "hold-sale", label: label("Hold Sale", "Verkauf parken", "Mettre en attente"), actionKey: "hold_sale", colorToken: "amber" },
        ],
        smartGroups: [
          { id: "favorite-products", label: label("Favorite Products", "Favoriten", "Produits favoris"), smartGroup: "favorites", icon: "star", backgroundColor: "#4f46e5" },
          { id: "fast-moving", label: label("Fast Moving", "Schnelldreher", "Meilleures ventes"), smartGroup: "fast_moving", icon: "zap", backgroundColor: "#0f766e" },
          { id: "recently-added", label: label("Recently Added", "Neu hinzugefuegt", "Ajouts recents"), smartGroup: "recently_added", icon: "sparkles", backgroundColor: "#2563eb" },
        ],
      },
      { id: "fresh", label: label("Fresh", "Frisch", "Frais"), columns: 4, categoryCodes: ["GROC_VEGETABLES", "GROC_FRUITS", "GROC_FRESH_BAKED", "GROC_FRIDGE", "GROC_FROZEN"] },
      { id: "grocery", label: label("Grocery", "Lebensmittel", "Epicerie"), columns: 4, categoryCodes: ["GROC_LENTILS", "GROC_RICE", "GROC_FLOUR_GRAINS", "GROC_SPICES", "GROC_OIL_GHEE", "GROC_CANNED", "GROC_SAUCES_PICKLES"] },
      { id: "drinks", label: label("Drinks", "Getraenke", "Boissons"), columns: 4, categoryCodes: ["GROC_JUICES", "GROC_TEA_COFFEE"] },
      { id: "household", label: label("Household", "Haushalt", "Maison"), columns: 4, categoryCodes: ["GROC_CLEANING", "GROC_HOUSEHOLD", "GROC_PERSONAL_CARE", "GROC_BABY", "GROC_PET_FOOD"] },
      {
        id: "manager",
        label: label("Manager", "Manager", "Gestion"),
        columns: 3,
        actions: [
          { id: "open-drawer", label: label("Open Drawer", "Kassenschublade oeffnen", "Ouvrir le tiroir"), actionKey: "open_drawer", requiredPermission: "open_cash_drawer_manual" },
          { id: "reprint-receipt", label: label("Reprint Receipt", "Bon erneut drucken", "Reimprimer le ticket"), actionKey: "reprint_receipt", requiredPermission: "reprint_receipt" },
          { id: "close-register", label: label("Close Register", "Kasse schliessen", "Fermer la caisse"), actionKey: "close_session", requiredPermission: "close_register_session" },
          { id: "sales-history", label: label("Sales History", "Verkaufsverlauf", "Historique des ventes"), actionKey: "sales_history", requiredPermission: "view_shift_report" },
        ],
      },
    ],
  },
};

export const POS_BUSINESS_TEMPLATES = [
  restaurantTemplate,
  groceryTemplate,
] as const;

export function getPosBusinessTemplate(templateKey: string) {
  return POS_BUSINESS_TEMPLATES.find(
    (template) => template.templateKey === templateKey,
  );
}

export function flattenTemplateCategories(
  categories: PosBusinessTemplateCategory[],
) {
  return categories.flatMap((category) => [
    category,
    ...(category.subcategories ?? []),
  ]);
}

function categoryTile(params: {
  category: PosBusinessTemplateCategory;
  categoryId: string;
  index: number;
}): PosDashboardTile {
  return {
    id: `category-${params.category.code.toLowerCase().replaceAll("_", "-")}-${params.index}`,
    tileType: "category",
    label: params.category.label,
    size: "medium",
    categoryId: params.categoryId,
    displayMode: "grid",
    icon: params.category.visual.icon,
    visual: {
      backgroundColor: params.category.visual.backgroundColor,
      textColor: params.category.visual.textColor,
      icon: params.category.visual.icon,
      imageMode: "icon",
      showImage: true,
      showLabel: true,
      showStock: false,
    },
    visibility: { isVisible: true },
  };
}

export function buildTemplatePosLayoutSchema(params: {
  template: PosBusinessTemplate;
  categoryIdsByCode: Map<string, string>;
}): PosDashboardLayoutSchema {
  const categoriesByCode = new Map(
    flattenTemplateCategories(params.template.categories).map((entry) => [
      entry.code,
      entry,
    ]),
  );

  return {
    version: 1,
    defaultScreenId: params.template.posLayout.screens[0]?.id ?? "main",
    settings: {
      tabMode: "top",
      defaultScreenId: params.template.posLayout.screens[0]?.id ?? "main",
      tileDensity: "comfortable",
      showSearchAlways: true,
      showBarcodeInputAlways: true,
    },
    tabs: params.template.posLayout.tabs,
    screens: params.template.posLayout.screens.map((screen) => {
      const categoryTiles = (screen.categoryCodes ?? []).flatMap(
        (categoryCode, index) => {
          const category = categoriesByCode.get(categoryCode);
          const categoryId = params.categoryIdsByCode.get(categoryCode);
          if (!category || !categoryId) return [];
          if (categoryCode === "REST_DAILY_SPECIALS") {
            return [
              {
                id: `smart-daily-specials-${index}`,
                tileType: "action",
                label: category.label,
                size: "medium",
                actionKey: "open_smart_group",
                actionPayload: { smartGroup: "daily_specials" },
                smartGroup: "daily_specials",
                icon: category.visual.icon,
                visual: {
                  backgroundColor: category.visual.backgroundColor,
                  textColor: category.visual.textColor,
                  icon: category.visual.icon,
                  imageMode: "icon",
                  showImage: true,
                  showLabel: true,
                  showStock: false,
                },
                visibility: { isVisible: true },
              } satisfies PosDashboardTile,
            ];
          }
          return [categoryTile({ category, categoryId, index })];
        },
      );
      const actionTiles: PosDashboardTile[] = (screen.actions ?? []).map(
        (action) => ({
          id: `action-${action.id}`,
          tileType: action.tileType ?? "action",
          label: action.label,
          size: action.tileType === "payment" ? "medium" : "medium",
          actionKey: action.actionKey,
          colorToken: action.colorToken ?? "slate",
          requiredPermission: action.requiredPermission,
          visual: {
            backgroundColor:
              action.tileType === "payment" ? "#059669" : "#334155",
            textColor: "#ffffff",
            imageMode: "none",
            showImage: false,
            showLabel: true,
          },
          visibility: { isVisible: true },
        }),
      );
      const infoTiles: PosDashboardTile[] = (screen.infoTiles ?? []).map(
        (tile) => ({
          id: `info-${tile.id}`,
          tileType: "info",
          label: tile.label,
          size: "wide",
          colorToken: tile.colorToken ?? "slate",
          icon: tile.icon,
          visual: {
            backgroundColor: "#0f766e",
            textColor: "#ffffff",
            icon: tile.icon,
            imageMode: "icon",
            showImage: true,
            showLabel: true,
          },
          visibility: { isVisible: true },
        }),
      );
      const smartGroupTiles: PosDashboardTile[] = (
        screen.smartGroups ?? []
      ).map((tile) => ({
        id: `smart-${tile.id}`,
        tileType: "action",
        label: tile.label,
        size: "medium",
        actionKey: "open_smart_group",
        actionPayload: { smartGroup: tile.smartGroup },
        smartGroup: tile.smartGroup,
        icon: tile.icon,
        visual: {
          backgroundColor: tile.backgroundColor,
          textColor: tile.textColor ?? "#ffffff",
          icon: tile.icon,
          imageMode: "icon",
          showImage: true,
          showLabel: true,
          showStock: false,
        },
        visibility: { isVisible: true },
      }));

      return {
        id: screen.id,
        label: screen.label,
        defaultColumns: screen.columns,
        regions: [
          {
            id: `${screen.id}-grid`,
            type: "tile_grid",
            columns: screen.columns,
            tileGroups: [
              {
                id: `${screen.id}-categories`,
                label: screen.label,
                tiles: [
                  ...categoryTiles,
                  ...smartGroupTiles,
                  ...infoTiles,
                  ...actionTiles,
                ],
              },
            ],
          },
        ],
      };
    }),
  };
}
