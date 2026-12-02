import type {
  BusinessTemplate,
  BusinessTemplateMetadata,
  BusinessTemplateReport,
  BusinessTemplateWorkflow,
} from "@/features/business-templates/types";
import type {
  PosBusinessTemplateCategory,
  PosBusinessTemplateLayoutDefinition,
  PosBusinessTemplateProductGroup,
} from "@/features/pos/templates/business-templates";
import type { PosDashboardTileLabel } from "@/features/pos/types";

export function label(en: string, de: string, fr: string): PosDashboardTileLabel {
  return { en, de, fr };
}

export function category(
  code: string,
  name: PosDashboardTileLabel,
  backgroundColor: string,
  textColor = "#ffffff",
  icon?: string,
): PosBusinessTemplateCategory {
  return {
    code,
    label: name,
    visual: { backgroundColor, textColor, icon },
  };
}

export function createBusinessTemplate(
  input: Omit<
    BusinessTemplate,
    | "templateKey"
    | "metadata"
    | "labels"
    | "name"
    | "description"
    | "primaryColor"
    | "secondaryColor"
    | "groups"
    | "productGroups"
    | keyof BusinessTemplateMetadata
  > & {
    key: string;
    name: PosDashboardTileLabel;
    description: PosDashboardTileLabel;
    icon: string;
    primaryColor: string;
    secondaryColor: string;
    categories: PosBusinessTemplateCategory[];
    groups: PosBusinessTemplateProductGroup[];
    workflow: BusinessTemplateWorkflow;
    reports: BusinessTemplateReport[];
    supports?: Partial<
      Pick<
        BusinessTemplateMetadata,
        | "supportsRestaurantTables"
        | "supportsBarcode"
        | "supportsScale"
        | "supportsKitchen"
        | "supportsVariants"
        | "supportsMembership"
        | "supportsAppointments"
        | "supportsStockTracking"
        | "supportsLotTracking"
        | "supportsExpiryTracking"
        | "supportsReturns"
        | "supportsReservations"
      >
    >;
  },
): BusinessTemplate {
  const supports = {
    supportsRestaurantTables: false,
    supportsBarcode: true,
    supportsScale: false,
    supportsKitchen: false,
    supportsVariants: false,
    supportsMembership: false,
    supportsAppointments: false,
    supportsStockTracking: true,
    supportsLotTracking: false,
    supportsExpiryTracking: false,
    supportsReturns: true,
    supportsReservations: false,
    ...input.supports,
  };

  return {
    ...input,
    ...supports,
    templateKey: input.key,
    labels: input.name,
    name: input.name,
    description: input.description,
    primaryColor: input.primaryColor,
    secondaryColor: input.secondaryColor,
    groups: input.groups,
    productGroups: input.groups,
    metadata: {
      key: input.key,
      name: input.name,
      description: input.description,
      icon: input.icon,
      primaryColor: input.primaryColor,
      secondaryColor: input.secondaryColor,
      ...supports,
    },
  };
}

export function createStarterPosLayout(params: {
  name: string;
  color: string;
  tabs: string[];
  mainCategoryCodes: string[];
  categoryGroups: Array<{
    id: string;
    label: PosDashboardTileLabel;
    categoryCodes: string[];
  }>;
}): PosBusinessTemplateLayoutDefinition {
  return {
    name: params.name,
    tabs: params.tabs.map((tab, index) => {
      const id = tab.toLowerCase().replaceAll(" ", "-");
      return {
        id: `tab-${id}`,
        label: label(tab, tab, tab),
        icon: index === 0 ? "home" : "layout-grid",
        targetScreenId: id,
        sortOrder: index + 1,
      };
    }),
    screens: params.categoryGroups.map((group) => ({
      id: group.id,
      label: group.label,
      columns: 4,
      categoryCodes: group.categoryCodes,
      actions:
        group.id === "main"
          ? [
              {
                id: "pay",
                label: label("Pay", "Zahlen", "Payer"),
                actionKey: "pay",
                tileType: "payment",
                colorToken: "emerald",
              },
              {
                id: "hold-sale",
                label: label("Hold Sale", "Verkauf parken", "Mettre en attente"),
                actionKey: "hold_sale",
                colorToken: "amber",
              },
            ]
          : undefined,
      smartGroups:
        group.id === "main"
          ? [
              {
                id: "favorite-products",
                label: label("Favorite Products", "Favoriten", "Produits favoris"),
                smartGroup: "favorites",
                icon: "star",
                backgroundColor: params.color,
              },
              {
                id: "fast-moving",
                label: label("Fast Moving", "Schnelldreher", "Meilleures ventes"),
                smartGroup: "fast_moving",
                icon: "zap",
                backgroundColor: "#0f766e",
              },
              {
                id: "recently-added",
                label: label("Recently Added", "Neu hinzugefuegt", "Ajouts recents"),
                smartGroup: "recently_added",
                icon: "sparkles",
                backgroundColor: "#2563eb",
              },
            ]
          : undefined,
    })),
  };
}

export function createSimpleIndustryTemplate(params: {
  key: string;
  name: PosDashboardTileLabel;
  description: PosDashboardTileLabel;
  icon: string;
  primaryColor: string;
  secondaryColor: string;
  categories: Array<[string, PosDashboardTileLabel, string, string?]>;
  groupNames: string[];
  features: string[];
  workflow: BusinessTemplateWorkflow;
  reports: BusinessTemplateReport[];
  recommendedBehaviorModules?: string[];
  supports?: Parameters<typeof createBusinessTemplate>[0]["supports"];
}): BusinessTemplate {
  const categories = params.categories.map(([code, name, background, icon]) =>
    category(code, name, background, "#ffffff", icon),
  );
  return createBusinessTemplate({
    key: params.key,
    name: params.name,
    description: params.description,
    icon: params.icon,
    primaryColor: params.primaryColor,
    secondaryColor: params.secondaryColor,
    theme: {
      primaryColor: params.primaryColor,
      secondaryColor: params.secondaryColor,
      accentColor: params.categories[0]?.[2] ?? params.primaryColor,
      tilePalette: params.categories.map((entry) => entry[2]).slice(0, 6),
    },
    categories,
    groups: params.groupNames.map((name) => ({
      code: `${params.key.toUpperCase().replaceAll("-", "_")}_${name
        .toUpperCase()
        .replaceAll(" ", "_")
        .replaceAll("&", "AND")}`,
      name,
    })),
    posLayout: createStarterPosLayout({
      name: `${params.name.en} POS template`,
      color: params.primaryColor,
      tabs: ["Main", "Catalog", "Manager"],
      mainCategoryCodes: categories.slice(0, 5).map((entry) => entry.code),
      categoryGroups: [
        {
          id: "main",
          label: label("Main", "Haupt", "Principal"),
          categoryCodes: categories.slice(0, 5).map((entry) => entry.code),
        },
        {
          id: "catalog",
          label: label("Catalog", "Katalog", "Catalogue"),
          categoryCodes: categories.map((entry) => entry.code),
        },
        {
          id: "manager",
          label: label("Manager", "Manager", "Gestion"),
          categoryCodes: [],
        },
      ],
    }),
    industryFeatures: params.features,
    recommendedBehaviorModules: params.recommendedBehaviorModules,
    workflow: params.workflow,
    reports: params.reports,
    permissions: {
      managerActions: ["manage_catalog", "returns", "reports"],
      cashierActions: ["sell", "search", "pay"],
    },
    supports: params.supports,
  });
}
