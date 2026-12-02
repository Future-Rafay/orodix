import type {
  PosBusinessTemplateCategory,
  PosBusinessTemplateHall,
  PosBusinessTemplateLayoutDefinition,
  PosBusinessTemplateProductGroup,
} from "@/features/pos/templates/business-templates";
import type { PosDashboardTileLabel } from "@/features/pos/types";

export type BusinessTemplateKey = string;

export type BusinessTemplateMetadata = {
  key: BusinessTemplateKey;
  name: PosDashboardTileLabel;
  description: PosDashboardTileLabel;
  icon: string;
  primaryColor: string;
  secondaryColor: string;
  supportsRestaurantTables: boolean;
  supportsBarcode: boolean;
  supportsScale: boolean;
  supportsKitchen: boolean;
  supportsVariants: boolean;
  supportsMembership: boolean;
  supportsAppointments: boolean;
  supportsStockTracking: boolean;
  supportsLotTracking: boolean;
  supportsExpiryTracking: boolean;
  supportsReturns: boolean;
  supportsReservations: boolean;
};

export type BusinessTemplateTheme = {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  tilePalette: string[];
};

export type BusinessTemplateWorkflow = {
  mode: "restaurant" | "scan" | "variant" | "serial" | "appointment" | "standard";
  steps: string[];
  posBehavior: {
    stayInCategoryMode?: boolean;
    stayInScanMode?: boolean;
    promptVariant?: boolean;
    promptSerial?: boolean;
    promptTable?: boolean;
    promptAppointment?: boolean;
  };
};

export type BusinessTemplateReport = {
  key: string;
  label: PosDashboardTileLabel;
};

export type BusinessTemplatePermissions = {
  managerActions: string[];
  cashierActions: string[];
};

export type BusinessTemplate = {
  key: BusinessTemplateKey;
  templateKey: BusinessTemplateKey;
  metadata: BusinessTemplateMetadata;
  labels: PosDashboardTileLabel;
  name: PosDashboardTileLabel;
  description: PosDashboardTileLabel;
  icon: string;
  theme: BusinessTemplateTheme;
  primaryColor: string;
  secondaryColor: string;
  supportsRestaurantTables: boolean;
  supportsBarcode: boolean;
  supportsScale: boolean;
  supportsKitchen: boolean;
  supportsVariants: boolean;
  supportsMembership: boolean;
  supportsAppointments: boolean;
  supportsStockTracking: boolean;
  supportsLotTracking: boolean;
  supportsExpiryTracking: boolean;
  supportsReturns: boolean;
  supportsReservations: boolean;
  categories: PosBusinessTemplateCategory[];
  groups: PosBusinessTemplateProductGroup[];
  productGroups: PosBusinessTemplateProductGroup[];
  posLayout: PosBusinessTemplateLayoutDefinition;
  industryFeatures: string[];
  recommendedBehaviorModules?: string[];
  workflow: BusinessTemplateWorkflow;
  reports: BusinessTemplateReport[];
  permissions: BusinessTemplatePermissions;
  restaurantHalls?: PosBusinessTemplateHall[];
};
