import type {
  CatalogCategoryRecord,
  ItemRecord,
  TaxProfileRecord,
} from "@/features/catalog/types";
import type { CustomerRecord } from "@/features/customers/types";
import type {
  ProductGroupItemRecord,
  ProductGroupRecord,
} from "@/features/ecommerce/types";
import type { InventoryLocationRecord } from "@/features/inventory/types";
import type { BranchSummary, MembershipRole } from "@/features/tenant/types";
import type { Locale } from "@/lib/i18n";
import type { PosBehaviorHooks } from "@/features/business-behaviors/server";
import type { PosBehaviorMetadata } from "@/features/pos/behavior-runtime";

export type PosPermission =
  | "open_register_session"
  | "close_register_session"
  | "sell_at_terminal"
  | "apply_manual_discount_pos"
  | "override_price_pos"
  | "refund_pos_sale"
  | "void_pos_sale_before_completion"
  | "open_cash_drawer_manual"
  | "manage_pos_layout"
  | "manage_terminals"
  | "reprint_receipt"
  | "view_shift_report";

export type PosTerminalRecord = {
  id: string;
  tenant_id: string;
  branch_id: string;
  code: string;
  name: string;
  is_active: boolean;
  require_open_session: boolean;
  default_inventory_location_id: string | null;
  config: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type PosTerminalDeviceConfigRecord = {
  id: string;
  tenant_id: string;
  terminal_id: string;
  device_type:
    | "receipt_printer"
    | "cash_drawer"
    | "barcode_scanner"
    | "customer_display";
  config: Record<string, unknown>;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
};

export type PosRegisterSessionRecord = {
  id: string;
  tenant_id: string;
  branch_id: string;
  terminal_id: string;
  opened_by: string;
  opened_at: string;
  opening_cash_amount: number;
  status: "open" | "closed";
  closed_by: string | null;
  closed_at: string | null;
  expected_cash_amount: number | null;
  counted_cash_amount: number | null;
  variance_amount: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type PosCashMovementRecord = {
  id: string;
  tenant_id: string;
  branch_id: string;
  terminal_id: string;
  register_session_id: string;
  movement_type:
    | "opening_float"
    | "cash_sale"
    | "cash_refund"
    | "manual_in"
    | "manual_out"
    | "closing_count";
  amount: number;
  currency_code: string;
  performed_by: string | null;
  reason: string | null;
  source_document_id: string | null;
  created_at: string;
};

export type PosDashboardTileLabel = Partial<Record<Locale, string>> & {
  en: string;
};

export type PosDashboardTileType =
  | "product"
  | "category"
  | "collection"
  | "navigation"
  | "action"
  | "payment"
  | "info";

export type PosTileVisualConfig = {
  backgroundColor?: string;
  textColor?: string;
  imageUrl?: string;
  imageMode?: "cover" | "contain" | "icon" | "none";
  icon?: string;
  showImage?: boolean;
  showLabel?: boolean;
  showPrice?: boolean;
  showStock?: boolean;
};

export type PosTileVisibilityConfig = {
  isVisible?: boolean;
  hiddenReason?: string;
};

export type PosDashboardTile = {
  id: string;
  tileType: PosDashboardTileType;
  label: PosDashboardTileLabel;
  size: "small" | "medium" | "large" | "wide";
  colorToken?: string;
  icon?: string;
  imagePath?: string | null;
  itemId?: string;
  categoryId?: string;
  productGroupId?: string;
  smartGroup?: "favorites" | "daily_specials" | "fast_moving" | "recently_added";
  targetScreenId?: string;
  displayMode?: "screen" | "grid" | "search";
  defaultQuantity?: number;
  promptQuantity?: boolean;
  showPrice?: boolean;
  showStockIndicator?: boolean;
  actionKey?: string;
  actionPayload?: Record<string, unknown>;
  requiredPermission?: PosPermission;
  visual?: PosTileVisualConfig;
  visibility?: PosTileVisibilityConfig;
};

export type PosDashboardTileGroup = {
  id: string;
  label: PosDashboardTileLabel;
  visual?: {
    backgroundColor?: string;
    textColor?: string;
    borderColor?: string;
  };
  isVisible?: boolean;
  tiles: PosDashboardTile[];
};

export type PosDashboardRegion = {
  id: string;
  type:
    | "tile-grid"
    | "tile_grid"
    | "action_bar"
    | "info_panel"
    | "product_search"
    | "cart_summary";
  columns?: number;
  tileGroups?: PosDashboardTileGroup[];
  tiles?: PosDashboardTile[];
};

export type PosDashboardScreen = {
  id: string;
  label: PosDashboardTileLabel;
  parentScreenId?: string | null;
  defaultColumns?: number;
  regions: PosDashboardRegion[];
};

export type PosDashboardLayoutSchema = {
  version: 1;
  publishedVersion?: number | null;
  settings?: {
    tabMode?: "top" | "left";
    defaultScreenId?: string;
    tileDensity?: "compact" | "comfortable" | "large";
    showSearchAlways?: boolean;
    showBarcodeInputAlways?: boolean;
  };
  tabs?: Array<{
    id: string;
    label: PosDashboardTileLabel;
    icon?: string;
    targetScreenId: string;
    sortOrder: number;
    visibilityCondition?: string | null;
  }>;
  screens: PosDashboardScreen[];
  defaultScreenId?: string;
};

export type PosDashboardLayoutRecord = {
  id: string;
  tenant_id: string;
  branch_id: string | null;
  terminal_id: string | null;
  name: string;
  is_default: boolean;
  layout_schema: PosDashboardLayoutSchema;
  status?: "draft" | "published" | "archived";
  version?: number;
  published_version?: number | null;
  scope_type?: "tenant" | "branch" | "terminal";
  published_at?: string | null;
  published_by?: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type PosReceiptConfigRecord = {
  id: string;
  tenant_id: string;
  branch_id: string | null;
  terminal_id: string | null;
  name: string;
  config: Record<string, unknown>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type PosSaleMetadataRecord = {
  id: string;
  tenant_id: string;
  sales_document_id: string;
  terminal_id: string;
  register_session_id: string;
  cashier_user_id: string | null;
  receipt_printed_at: string | null;
  receipt_reprint_count: number;
  payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type PosRegisterSessionSummary = {
  openingCashAmount: number;
  cashSales: number;
  cashRefunds: number;
  manualCashIn: number;
  manualCashOut: number;
  expectedCashAmount: number;
  cardTotal: number;
  mobilePaymentTotal: number;
  otherPaymentTotal: number;
  totalSales: number;
  salesCount: number;
};

export type PosSessionSaleHistoryEntry = {
  id: string;
  document_number: string | null;
  issued_at: string | null;
  total_amount: number;
  payment_method: string | null;
  cashier_user_id: string | null;
  receipt_reprint_count: number;
};

export type PosHeldSaleRecord = {
  id: string;
  tenant_id: string;
  branch_id: string;
  terminal_id: string;
  register_session_id: string | null;
  held_by: string | null;
  customer_id: string | null;
  note: string | null;
  cart_payload: {
    lines: PosCartLineInput[];
    customerId?: string | null;
    note?: string | null;
    totals?: Record<string, unknown>;
  };
  status: "held" | "resumed" | "canceled" | "expired";
  held_at: string;
  resumed_at: string | null;
  canceled_at: string | null;
};

export type RestaurantHallRecord = {
  id: string;
  tenant_id: string;
  branch_id: string | null;
  name: string;
  code: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
};

export type RestaurantTableRecord = {
  id: string;
  tenant_id: string;
  hall_id: string;
  table_number: string;
  display_name: string | null;
  seats: number | null;
  x_position: number | null;
  y_position: number | null;
  shape: "rectangle" | "round";
  is_active: boolean;
  created_at: string;
};

export type RestaurantOrderRecord = {
  id: string;
  tenant_id: string;
  branch_id: string;
  terminal_id: string;
  register_session_id: string | null;
  table_id: string | null;
  customer_id: string | null;
  service_mode: "dine_in" | "takeaway";
  status: "open" | "billed" | "canceled";
  order_note: string | null;
  cart_payload: {
    lines: PosCartLineInput[];
    customerId?: string | null;
    note?: string | null;
    serviceMode?: "dine_in" | "takeaway";
    tableId?: string | null;
    totals?: Record<string, unknown>;
  };
  sales_document_id: string | null;
  opened_by: string | null;
  opened_at: string;
  updated_at: string;
};

export type PosReturnLookupLine = {
  sourceLineId: string;
  itemId: string | null;
  description: string;
  quantitySold: number;
  quantityReturned: number;
  maxReturnable: number;
  unitPrice: number;
  lineTotal: number;
  trackInventory: boolean;
  unitSnapshot: string;
};

export type PosReturnReceiptPayload = {
  returnId: string;
  returnNumber: string | null;
  originalReceiptNumber: string | null;
  createdAt: string;
  cashierUserId: string;
  refundMethod: string;
  refundAmount: number;
  reason: string | null;
  lines: Array<{
    description: string;
    quantity: number;
    lineTotal: number;
    restockCondition: string;
  }>;
};

export type PosCartLineInput = {
  itemId: string;
  quantity: number;
  manualUnitPrice?: boolean;
  unitPrice?: number;
  manualDiscount?: boolean;
  discountType?: "percent" | "fixed";
  discountValue?: number;
  sourceInventoryLocationId?: string | null;
  note?: string;
  behaviorMetadata?: PosBehaviorMetadata;
};

export type PosPaymentInput = {
  method: "cash" | "card" | "bank_transfer" | "mobile_payment" | "other";
  amount: number;
  tenderedAmount?: number | null;
  reference?: string | null;
};

export type PosCompleteSaleInput = {
  terminalId: string;
  registerSessionId: string | null;
  customerId?: string | null;
  locale: Locale;
  note?: string;
  lines: PosCartLineInput[];
  payments: PosPaymentInput[];
};

export type PosResolvedCartLine = PosCartLineInput & {
  item: ItemRecord;
  description: string;
  unitSnapshot: string;
  unitPrice: number;
  discountType: "percent" | "fixed";
  discountValue: number;
  taxProfile: TaxProfileRecord | null;
  taxRate: number;
  taxMode: TaxProfileRecord["mode"];
  priceSource: string;
  discountSource: string;
};

export type PosReceiptSnapshot = {
  locale_code: Locale;
  labels: {
    receipt_title: string;
    cashier: string;
    terminal: string;
    customer: string;
    payment: string;
    change_due: string;
    subtotal: string;
    tax: string;
    total: string;
  };
  tenant: {
    id: string;
    name: string;
  };
  branch: {
    id: string;
    code: string;
    name: string;
  };
  terminal: {
    id: string;
    code: string;
    name: string;
  };
  cashier: {
    userId: string;
    email: string | null;
  };
  customer: {
    id: string;
    displayName: string;
  } | null;
  issuedAt: string;
  lines: Array<{
    description: string;
    quantity: number;
    unitSnapshot: string;
    unitPrice: number;
    discountAmount: number;
    taxRate: number;
    lineTotal: number;
  }>;
  payments: PosPaymentInput[];
  totals: {
    subtotal: number;
    discount: number;
    tax: number;
    total: number;
    paid: number;
    changeDue: number;
  };
};

export type PosTerminalSummary = PosTerminalRecord & {
  branch?: BranchSummary;
  defaultLocation?: InventoryLocationRecord | null;
};

export type PosTerminalManagementEntry = PosTerminalSummary & {
  assignedLayout?: PosDashboardLayoutRecord | null;
};

export type PosLaunchContext = {
  terminals: PosTerminalSummary[];
  activeSessions: PosRegisterSessionRecord[];
  branches: BranchSummary[];
  customers: CustomerRecord[];
  items: ItemRecord[];
  categories: CatalogCategoryRecord[];
  taxes: TaxProfileRecord[];
  productGroups: ProductGroupRecord[];
  productGroupItems: ProductGroupItemRecord[];
  locations: InventoryLocationRecord[];
  restaurantHalls: RestaurantHallRecord[];
  restaurantTables: RestaurantTableRecord[];
  activeRestaurantOrders: RestaurantOrderRecord[];
  behaviorHooks: PosBehaviorHooks;
  role: MembershipRole;
};
