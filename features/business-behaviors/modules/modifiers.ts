import {
  behaviorLabel,
  type BusinessBehaviorModule,
} from "@/features/business-behaviors/types";

export const modifiersBehaviorModule = {
  key: "modifiers",
  labels: behaviorLabel("Modifiers", "Optionen", "Options"),
  descriptions: behaviorLabel(
    "Prompts for item modifiers such as size, toppings, extras, removals, and preparation notes.",
    "Fragt Artikeloptionen wie Groesse, Toppings, Extras, Entfernungen und Zubereitungsnotizen ab.",
    "Demande les options d'article comme taille, garnitures, extras, retraits et notes de preparation.",
  ),
  supportedIndustries: ["restaurant-cafe", "cafe", "bakery", "fashion", "beauty"],
  itemBehaviorFields: [
    {
      key: "pos_variant_options",
      label: behaviorLabel("POS variants", "POS-Varianten", "Variantes POS"),
      fieldType: "json",
    },
    {
      key: "modifier_group_ids",
      label: behaviorLabel("Modifier groups", "Optionsgruppen", "Groupes d'options"),
      fieldType: "json",
    },
    {
      key: "modifier_required",
      label: behaviorLabel("Require selection", "Auswahl erforderlich", "Selection obligatoire"),
      fieldType: "boolean",
    },
  ],
  posHooks: {
    beforeAddToCart: ["prompt_item_modifiers"],
    afterAddToCart: ["snapshot_selected_modifiers"],
  },
  reportKeys: ["modifier_sales", "variant_sales"],
  configSchema: {
    version: 1,
    fields: [
      {
        key: "allowFreeTextNotes",
        label: behaviorLabel("Free text notes", "Freitextnotizen", "Notes libres"),
        fieldType: "boolean",
        defaultValue: true,
      },
    ],
  },
} satisfies BusinessBehaviorModule;
