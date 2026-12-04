import { cache } from "react";

import { getPosBehaviorHooks } from "@/features/business-behaviors/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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
import type {
  PosDashboardLayoutRecord,
  PosHeldSaleRecord,
  PosLaunchContext,
  PosReceiptConfigRecord,
  PosRegisterSessionRecord,
  PosRegisterSessionSummary,
  RestaurantHallRecord,
  RestaurantOrderRecord,
  RestaurantTableRecord,
  PosSaleMetadataRecord,
  PosSessionSaleHistoryEntry,
  PosTerminalDeviceConfigRecord,
  PosTerminalManagementEntry,
  PosTerminalRecord,
  PosTerminalSummary,
} from "@/features/pos/types";
import {
  buildSystemDefaultPosLayout,
  resolvePosLayoutByPriority,
} from "@/features/pos/server/engine";
import { CATALOG_ITEM_SELECT } from "@/features/catalog/server/repository";
import { fetchAllRows } from "@/lib/postgrest";
import { takeSingle } from "@/lib/utils";

const POS_ITEM_SELECT = CATALOG_ITEM_SELECT;


export const getPosLaunchContext = cache(async function getPosLaunchContext(
  tenantId: string,
  userId: string,
): Promise<PosLaunchContext> {
  const supabase = await createSupabaseServerClient();

  const [
    { data: membership, error: membershipError },
    { data: terminals, error: terminalError },
    { data: sessions, error: sessionError },
    { data: branches, error: branchError },
    { data: customers, error: customerError },
    { data: items, error: itemError },
    { data: taxes, error: taxError },
    { data: categories, error: categoryError },
    { data: productGroups, error: productGroupError },
    { data: productGroupItems, error: productGroupItemError },
    { data: locations, error: locationError },
    { data: restaurantHalls, error: restaurantHallError },
    { data: restaurantTables, error: restaurantTableError },
    { data: restaurantOrders, error: restaurantOrderError },
    { data: posLineRows, error: posLineError },
    behaviorHooks,
  ] = await Promise.all([
    supabase
      .from("tenant_memberships")
      .select("role")
      .eq("is_active", true)
      .eq("tenant_id", tenantId)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("pos_terminals")
      .select(
        "id, tenant_id, branch_id, code, name, is_active, require_open_session, default_inventory_location_id, config, created_at, updated_at, branch:branches(id, code, name, is_default), defaultLocation:inventory_locations(id, tenant_id, branch_id, code, name, description, is_active, is_default, created_by, created_at, updated_at)",
      )
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("pos_register_sessions")
      .select(
        "id, tenant_id, branch_id, terminal_id, opened_by, opened_at, opening_cash_amount, status, closed_by, closed_at, expected_cash_amount, counted_cash_amount, variance_amount, notes, created_at, updated_at",
      )
      .eq("tenant_id", tenantId)
      .eq("status", "open")
      .order("opened_at", { ascending: false }),
    supabase
      .from("branches")
      .select("id, code, name, is_default")
      .eq("tenant_id", tenantId)
      .order("name"),
    fetchAllRows((from, to) =>
      supabase
        .from("customers")
        .select(
          "id, tenant_id, customer_code, display_name, legal_name, email, phone, tax_number, customer_group_id, default_payment_terms_id, default_discount_percent, reminder_fee_override, reminders_disabled, preferred_locale, billing_address, shipping_address, is_active, created_at, updated_at",
        )
        .eq("tenant_id", tenantId)
        .eq("is_active", true)
        .order("display_name")
        .order("id")
        .range(from, to),
    ).then((data) => ({ data, error: null })),
    fetchAllRows((from, to) =>
      supabase
        .from("catalog_items")
        .select(POS_ITEM_SELECT)
        .eq("tenant_id", tenantId)
        .eq("is_active", true)
        .eq("allow_sales_pos", true)
        .eq("show_in_pos", true)
        .order("sku")
        .order("id")
        .range(from, to),
    ).then((data) => ({ data, error: null })),
    supabase
      .from("tax_profiles")
      .select(
        "id, tenant_id, code, name, rate_percent, mode, is_default, is_active",
      )
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("is_default", { ascending: false }),
    supabase
      .from("catalog_categories")
      .select(
        "id, tenant_id, code, parent_id, level, is_active, name_translations, created_at, updated_at",
      )
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("level")
      .order("code"),
    supabase
      .from("product_groups")
      .select(
        "id, tenant_id, code, name, group_type, is_active, created_at, updated_at",
      )
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("product_group_items")
      .select(
        "id, tenant_id, product_group_id, item_id, sort_order, created_at",
      )
      .eq("tenant_id", tenantId)
      .order("sort_order"),
    supabase
      .from("inventory_locations")
      .select(
        "id, tenant_id, branch_id, code, name, description, is_active, is_default, created_by, created_at, updated_at",
      )
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("restaurant_halls")
      .select("id, tenant_id, branch_id, name, code, sort_order, is_active, created_at")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("sort_order"),
    supabase
      .from("restaurant_tables")
      .select("id, tenant_id, hall_id, table_number, display_name, seats, x_position, y_position, shape, is_active, created_at")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("table_number"),
    supabase
      .from("restaurant_orders")
      .select("id, tenant_id, branch_id, terminal_id, register_session_id, table_id, customer_id, service_mode, status, order_note, cart_payload, sales_document_id, opened_by, opened_at, updated_at")
      .eq("tenant_id", tenantId)
      .eq("status", "open")
      .order("opened_at", { ascending: false }),
    // One total per item from the database: reading the sale lines hit the 1,000-row cap.
    fetchAllRows<{ item_id: string; quantity: number | string }>((from, to) =>
      supabase.rpc("pos_item_sales_totals", { p_tenant_id: tenantId }).order("item_id").range(from, to),
    ).then(
      (data) => ({ data, error: null }),
      (error: unknown) => ({ data: null, error }),
    ),
    getPosBehaviorHooks(tenantId),
  ]);

  if (membershipError) throw membershipError;
  if (terminalError) throw terminalError;
  if (sessionError) throw sessionError;
  if (branchError) throw branchError;
  if (customerError) throw customerError;
  if (itemError) throw itemError;
  if (taxError) throw taxError;
  if (categoryError) throw categoryError;
  if (productGroupError) throw productGroupError;
  if (productGroupItemError) throw productGroupItemError;
  if (locationError) throw locationError;
  if (restaurantHallError) throw restaurantHallError;
  if (restaurantTableError) throw restaurantTableError;
  if (restaurantOrderError) throw restaurantOrderError;
  if (posLineError) throw posLineError;

  const salesCountByItemId = new Map<string, number>();
  for (const row of posLineRows ?? []) salesCountByItemId.set(row.item_id, Number(row.quantity));

  return {
    terminals: (terminals ?? []).map((terminal) => ({
      ...(terminal as PosTerminalRecord),
      branch: takeSingle(terminal.branch as unknown as BranchSummary[] | null),
      defaultLocation:
        takeSingle(
          terminal.defaultLocation as InventoryLocationRecord[] | null,
        ) ?? null,
    })) as PosTerminalSummary[],
    activeSessions: (sessions ?? []) as PosRegisterSessionRecord[],
    branches: (branches ?? []).map((branch) => ({
      id: branch.id,
      code: branch.code,
      name: branch.name,
      isDefault: branch.is_default,
    })) as unknown as BranchSummary[],
    customers: (customers ?? []) as CustomerRecord[],
    items: (items ?? []).map((entry) => ({
      ...(entry as ItemRecord),
      pos_sales_count: salesCountByItemId.get(entry.id as string) ?? 0,
    })) as ItemRecord[],
    taxes: (taxes ?? []) as TaxProfileRecord[],
    categories: (categories ?? []) as CatalogCategoryRecord[],
    productGroups: (productGroups ?? []) as ProductGroupRecord[],
    productGroupItems: (productGroupItems ?? []) as ProductGroupItemRecord[],
    locations: (locations ?? []) as InventoryLocationRecord[],
    restaurantHalls: (restaurantHalls ?? []) as RestaurantHallRecord[],
    restaurantTables: (restaurantTables ?? []) as RestaurantTableRecord[],
    activeRestaurantOrders: (restaurantOrders ?? []) as RestaurantOrderRecord[],
    behaviorHooks,
    role: (membership?.role ?? "staff") as MembershipRole,
  };
});

export async function getPosTerminalById(tenantId: string, terminalId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("pos_terminals")
    .select(
      "id, tenant_id, branch_id, code, name, is_active, require_open_session, default_inventory_location_id, config, created_at, updated_at",
    )
    .eq("tenant_id", tenantId)
    .eq("id", terminalId)
    .maybeSingle();

  if (error) throw error;
  return data as PosTerminalRecord | null;
}

export async function getPosTerminalManagementEntries(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const [{ data: terminals, error: terminalError }, layouts] =
    await Promise.all([
      supabase
        .from("pos_terminals")
        .select(
          "id, tenant_id, branch_id, code, name, is_active, require_open_session, default_inventory_location_id, config, created_at, updated_at, branch:branches(id, code, name, is_default), defaultLocation:inventory_locations(id, tenant_id, branch_id, code, name, description, is_active, is_default, created_by, created_at, updated_at)",
        )
        .eq("tenant_id", tenantId)
        .order("name"),
      getPosDashboardLayouts(tenantId),
    ]);

  if (terminalError) throw terminalError;

  return ((terminals ?? []) as unknown[]).map((entry) => {
    const terminal = entry as PosTerminalSummary;
    const assignedLayoutId =
      typeof terminal.config?.assignedLayoutId === "string"
        ? terminal.config.assignedLayoutId
        : null;
    const assignedLayout =
      (assignedLayoutId
        ? layouts.find((layout) => layout.id === assignedLayoutId)
        : layouts.find((layout) => layout.terminal_id === terminal.id)) ??
      layouts.find(
        (layout) =>
          !layout.terminal_id && layout.branch_id === terminal.branch_id,
      ) ??
      layouts.find((layout) => layout.is_default) ??
      null;

    return {
      ...terminal,
      branch: takeSingle(
        terminal.branch as unknown as BranchSummary[] | BranchSummary | null,
      ),
      defaultLocation:
        takeSingle(
          terminal.defaultLocation as
            | InventoryLocationRecord[]
            | InventoryLocationRecord
            | null,
        ) ?? null,
      assignedLayout,
    };
  }) as PosTerminalManagementEntry[];
}

export async function getPosTerminalDeviceConfigs(
  tenantId: string,
  terminalId: string,
) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("pos_terminal_device_configs")
    .select(
      "id, tenant_id, terminal_id, device_type, config, is_enabled, created_at, updated_at",
    )
    .eq("tenant_id", tenantId)
    .eq("terminal_id", terminalId)
    .order("device_type");

  if (error) throw error;
  return (data ?? []) as PosTerminalDeviceConfigRecord[];
}

export async function getOpenRegisterSession(
  tenantId: string,
  terminalId: string,
) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("pos_register_sessions")
    .select(
      "id, tenant_id, branch_id, terminal_id, opened_by, opened_at, opening_cash_amount, status, closed_by, closed_at, expected_cash_amount, counted_cash_amount, variance_amount, notes, created_at, updated_at",
    )
    .eq("tenant_id", tenantId)
    .eq("terminal_id", terminalId)
    .eq("status", "open")
    .maybeSingle();

  if (error) throw error;
  return data as PosRegisterSessionRecord | null;
}

export async function getPosPricingLookups(params: {
  tenantId: string;
  customerId?: string | null;
  itemIds: string[];
}) {
  const supabase = await createSupabaseServerClient();
  const uniqueItemIds = [...new Set(params.itemIds)].filter(Boolean);

  const { data: customer, error: customerError } = params.customerId
    ? await supabase
        .from("customers")
        .select(
          "id, tenant_id, customer_code, display_name, legal_name, email, phone, tax_number, customer_group_id, default_payment_terms_id, default_discount_percent, reminder_fee_override, reminders_disabled, preferred_locale, billing_address, shipping_address, is_active, created_at, updated_at",
        )
        .eq("tenant_id", params.tenantId)
        .eq("id", params.customerId)
        .maybeSingle()
    : { data: null, error: null };

  if (customerError) throw customerError;

  const [
    { data: items, error: itemError },
    { data: taxes, error: taxError },
    { data: customerItemPrices, error: customerItemPriceError },
    { data: customerGroupItemPrices, error: customerGroupItemPriceError },
    { data: discountRules, error: discountRulesError },
  ] = await Promise.all([
    supabase
      .from("catalog_items")
      .select(POS_ITEM_SELECT)
      .eq("tenant_id", params.tenantId)
      .eq("is_active", true)
      .eq("allow_sales_pos", true)
      .eq("show_in_pos", true)
      .in("id", uniqueItemIds),
    supabase
      .from("tax_profiles")
      .select(
        "id, tenant_id, code, name, rate_percent, mode, is_default, is_active",
      )
      .eq("tenant_id", params.tenantId)
      .eq("is_active", true),
    params.customerId
      ? supabase
          .from("customer_item_prices")
          .select("item_id, fixed_price, discount_percent")
          .eq("tenant_id", params.tenantId)
          .eq("customer_id", params.customerId)
          .in("item_id", uniqueItemIds)
      : Promise.resolve({ data: [], error: null }),
    customer?.customer_group_id
      ? supabase
          .from("customer_group_item_prices")
          .select("item_id, fixed_price, discount_percent")
          .eq("tenant_id", params.tenantId)
          .eq("customer_group_id", customer.customer_group_id)
          .in("item_id", uniqueItemIds)
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("discount_rules")
      .select(
        "scope, customer_id, customer_group_id, item_id, discount_type, value, priority, created_at",
      )
      .eq("tenant_id", params.tenantId)
      .eq("is_active", true),
  ]);

  if (itemError) throw itemError;
  if (taxError) throw taxError;
  if (customerItemPriceError) throw customerItemPriceError;
  if (customerGroupItemPriceError) throw customerGroupItemPriceError;
  if (discountRulesError) throw discountRulesError;

  return {
    customer: (customer ?? null) as CustomerRecord | null,
    items: (items ?? []) as ItemRecord[],
    taxes: (taxes ?? []) as TaxProfileRecord[],
    customerItemPrices: (customerItemPrices ?? []) as Array<{
      item_id: string;
      fixed_price: number | string | null;
      discount_percent: number | string | null;
    }>,
    customerGroupItemPrices: (customerGroupItemPrices ?? []) as Array<{
      item_id: string;
      fixed_price: number | string | null;
      discount_percent: number | string | null;
    }>,
    discountRules: (discountRules ?? []) as Array<{
      scope: string;
      customer_id: string | null;
      customer_group_id: string | null;
      item_id: string | null;
      discount_type: "percent" | "fixed";
      value: number | string;
      priority: number | null;
      created_at: string;
    }>,
  };
}

export async function getPosDashboardLayouts(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("pos_dashboard_layouts")
    .select(
      "id, tenant_id, branch_id, terminal_id, name, is_default, layout_schema, status, version, published_version, scope_type, published_at, published_by, is_active, created_by, created_at, updated_at",
    )
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as PosDashboardLayoutRecord[];
}

export async function getResolvedPosLayout(params: {
  tenantId: string;
  branchId?: string | null;
  terminalId?: string | null;
}) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("pos_dashboard_layouts")
    .select(
      "id, tenant_id, branch_id, terminal_id, name, is_default, layout_schema, status, version, published_version, scope_type, published_at, published_by, is_active, created_by, created_at, updated_at",
    )
    .eq("tenant_id", params.tenantId)
    .eq("is_active", true)
    .eq("status", "published")
    .order("terminal_id", { ascending: false })
    .order("branch_id", { ascending: false })
    .order("is_default", { ascending: false })
    .order("updated_at", { ascending: false });

  if (error) throw error;

  return (
    resolvePosLayoutByPriority((data ?? []) as PosDashboardLayoutRecord[], {
      branchId: params.branchId,
      terminalId: params.terminalId,
      requirePublished: true,
    }) ?? buildSystemDefaultPosLayout(params.tenantId)
  );
}

export async function getPosReceiptConfig(params: {
  tenantId: string;
  branchId?: string | null;
  terminalId?: string | null;
}) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("pos_receipt_configs")
    .select(
      "id, tenant_id, branch_id, terminal_id, name, config, is_active, created_at, updated_at",
    )
    .eq("tenant_id", params.tenantId)
    .eq("is_active", true)
    .order("terminal_id", { ascending: false })
    .order("branch_id", { ascending: false })
    .order("updated_at", { ascending: false });

  if (error) throw error;
  const configs = (data ?? []) as PosReceiptConfigRecord[];

  return (
    configs.find(
      (config) =>
        config.terminal_id && config.terminal_id === params.terminalId,
    ) ??
    configs.find(
      (config) =>
        !config.terminal_id &&
        config.branch_id &&
        config.branch_id === params.branchId,
    ) ??
    configs[0] ??
    null
  );
}

export async function getPosSaleMetadata(
  tenantId: string,
  salesDocumentId: string,
) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("pos_sale_metadata")
    .select(
      "id, tenant_id, sales_document_id, terminal_id, register_session_id, cashier_user_id, receipt_printed_at, receipt_reprint_count, payload, created_at, updated_at",
    )
    .eq("tenant_id", tenantId)
    .eq("sales_document_id", salesDocumentId)
    .maybeSingle();

  if (error) throw error;
  return data as PosSaleMetadataRecord | null;
}

export async function getPosRegisterSessionSummary(
  tenantId: string,
  sessionId: string,
): Promise<PosRegisterSessionSummary> {
  const supabase = await createSupabaseServerClient();
  const [
    { data: session, error: sessionError },
    { data: cashMovements, error: cashError },
    { data: metadataRows, error: metadataError },
  ] = await Promise.all([
    supabase
      .from("pos_register_sessions")
      .select("opening_cash_amount")
      .eq("tenant_id", tenantId)
      .eq("id", sessionId)
      .maybeSingle(),
    supabase
      .from("pos_cash_movements")
      .select("movement_type, amount")
      .eq("tenant_id", tenantId)
      .eq("register_session_id", sessionId),
    supabase
      .from("pos_sale_metadata")
      .select(
        "sales_document_id, payload, invoice:invoices(total_amount, invoice_payments(payment_method, amount))",
      )
      .eq("tenant_id", tenantId)
      .eq("register_session_id", sessionId),
  ]);

  if (sessionError) throw sessionError;
  if (cashError) throw cashError;
  if (metadataError) throw metadataError;

  const cashSummary = (cashMovements ?? []).reduce(
    (summary, movement) => {
      const amount = Number(movement.amount ?? 0);
      switch (movement.movement_type) {
        case "opening_float":
          summary.openingCashAmount += amount;
          break;
        case "cash_sale":
          summary.cashSales += amount;
          break;
        case "cash_refund":
          summary.cashRefunds += amount;
          break;
        case "manual_in":
          summary.manualCashIn += amount;
          break;
        case "manual_out":
          summary.manualCashOut += amount;
          break;
      }
      return summary;
    },
    {
      openingCashAmount: 0,
      cashSales: 0,
      cashRefunds: 0,
      manualCashIn: 0,
      manualCashOut: 0,
    },
  );

  const paymentSummary = (metadataRows ?? []).reduce(
    (summary, row) => {
      const invoice = Array.isArray(row.invoice) ? row.invoice[0] : row.invoice;
      summary.totalSales += Number(invoice?.total_amount ?? 0);
      summary.salesCount += 1;
      const payments = Array.isArray(invoice?.invoice_payments)
        ? invoice.invoice_payments
        : [];
      for (const payment of payments) {
        const amount = Number(payment.amount ?? 0);
        if (payment.payment_method === "card") summary.cardTotal += amount;
        else if (payment.payment_method === "mobile_payment") {
          summary.mobilePaymentTotal += amount;
        } else if (payment.payment_method !== "cash") {
          summary.otherPaymentTotal += amount;
        }
      }
      return summary;
    },
    {
      cardTotal: 0,
      mobilePaymentTotal: 0,
      otherPaymentTotal: 0,
      totalSales: 0,
      salesCount: 0,
    },
  );

  const openingCashAmount =
    cashSummary.openingCashAmount || Number(session?.opening_cash_amount ?? 0);

  return {
    ...cashSummary,
    openingCashAmount,
    ...paymentSummary,
    expectedCashAmount:
      openingCashAmount +
      cashSummary.cashSales +
      cashSummary.manualCashIn -
      cashSummary.manualCashOut -
      cashSummary.cashRefunds,
  };
}

export async function getPosSessionSalesHistory(
  tenantId: string,
  sessionId: string,
): Promise<PosSessionSaleHistoryEntry[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("pos_sale_metadata")
    .select(
      "sales_document_id, cashier_user_id, receipt_reprint_count, payload, invoice:invoices(id, document_number, issued_at, total_amount, invoice_payments(payment_method))",
    )
    .eq("tenant_id", tenantId)
    .eq("register_session_id", sessionId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) throw error;

  return (data ?? []).map((row) => {
    const invoice = Array.isArray(row.invoice) ? row.invoice[0] : row.invoice;
    const payments = Array.isArray(invoice?.invoice_payments)
      ? invoice.invoice_payments
      : [];
    return {
      id: row.sales_document_id,
      document_number: invoice?.document_number ?? null,
      issued_at: invoice?.issued_at ?? null,
      total_amount: Number(invoice?.total_amount ?? 0),
      payment_method: payments[0]?.payment_method ?? null,
      cashier_user_id: row.cashier_user_id,
      receipt_reprint_count: Number(row.receipt_reprint_count ?? 0),
    };
  });
}

export async function getHeldPosSales(params: {
  tenantId: string;
  terminalId?: string | null;
  registerSessionId?: string | null;
}) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("pos_held_sales")
    .select(
      "id, tenant_id, branch_id, terminal_id, register_session_id, held_by, customer_id, note, cart_payload, status, held_at, resumed_at, canceled_at",
    )
    .eq("tenant_id", params.tenantId)
    .eq("status", "held")
    .order("held_at", { ascending: false });

  if (params.terminalId) {
    query = query.eq("terminal_id", params.terminalId);
  }
  if (params.registerSessionId) {
    query = query.eq("register_session_id", params.registerSessionId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as PosHeldSaleRecord[];
}
