import {
  behaviorLabel,
  type BusinessBehaviorModule,
} from "@/features/business-behaviors/types";

export const kitchenBehaviorModule = {
  key: "kitchen",
  labels: behaviorLabel("Kitchen", "Kueche", "Cuisine"),
  descriptions: behaviorLabel(
    "Routes prepared items to kitchen queues, stations, and future kitchen display workflows.",
    "Leitet vorbereitete Artikel an Kuechenwarteschlangen, Stationen und kuenftige KDS-Workflows.",
    "Achemine les articles prepares vers les files cuisine, les postes et les futurs ecrans cuisine.",
  ),
  supportedIndustries: ["restaurant-cafe", "cafe", "bakery"],
  itemBehaviorFields: [
    {
      key: "kitchen_route",
      label: behaviorLabel("Kitchen route", "Kuechenroute", "Route cuisine"),
      fieldType: "select",
      options: [
        { value: "hot_kitchen", label: behaviorLabel("Hot kitchen", "Warme Kueche", "Cuisine chaude") },
        { value: "bar", label: behaviorLabel("Bar", "Bar", "Bar") },
        { value: "bakery", label: behaviorLabel("Bakery", "Backstube", "Boulangerie") },
      ],
    },
    {
      key: "prep_station",
      label: behaviorLabel("Prep station", "Vorbereitungsstation", "Poste de preparation"),
      fieldType: "text",
    },
    {
      key: "kitchen_print_enabled",
      label: behaviorLabel("Print to kitchen", "In Kueche drucken", "Imprimer en cuisine"),
      fieldType: "boolean",
    },
  ],
  posHooks: {
    afterAddToCart: ["queue_kitchen_line"],
    beforePayment: ["confirm_open_kitchen_items"],
  },
  reportKeys: ["kitchen_items", "prep_time", "station_sales"],
  configSchema: {
    version: 1,
    fields: [
      {
        key: "defaultKitchenRoute",
        label: behaviorLabel("Default route", "Standardroute", "Route par defaut"),
        fieldType: "text",
      },
      {
        key: "printOnAddToCart",
        label: behaviorLabel("Print on add", "Beim Hinzufuegen drucken", "Imprimer a l'ajout"),
        fieldType: "boolean",
        defaultValue: false,
      },
    ],
  },
} satisfies BusinessBehaviorModule;
