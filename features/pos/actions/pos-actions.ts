"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  closeRegisterSessionSchema,
  completePosSaleSchema,
  previewPosCartSchema,
  openCashDrawerSchema,
  openRegisterSessionSchema,
  logReceiptPrintSchema,
  holdPosSaleSchema,
  heldSaleIdSchema,
  saveRestaurantOrderSchema,
  listHeldPosSalesSchema,
  lookupPosReturnSchema,
  completePosReturnSchema,
  reprintReceiptSchema,
  posTerminalFormSchema,
  savePosDashboardLayoutSchema,
  type CloseRegisterSessionValues,
  type CompletePosSaleValues,
  type SaveRestaurantOrderValues,
  type OpenCashDrawerValues,
  type LogReceiptPrintValues,
  type HoldPosSaleValues,
  type HeldSaleIdValues,
  type ListHeldPosSalesValues,
  type LookupPosReturnValues,
  type CompletePosReturnValues,
  type OpenRegisterSessionValues,
  type ReprintReceiptValues,
  type PosTerminalFormValues,
  type SavePosDashboardLayoutValues,
} from "@/features/pos/schemas";
import {
  calculatePosPaymentSummary,
  buildPosResolvedLines,
  calculatePosTotals,
  hasPosPermission,
  validatePosLayoutReferences,
} from "@/features/pos/server/engine";
import {
  getPosPricingLookups,
  getPosTerminalById,
} from "@/features/pos/server/repository";
import { CATALOG_ITEM_SELECT } from "@/features/catalog/server/repository";
import { validatePosBehaviorMetadata } from "@/features/pos/behavior-runtime";
import {
  buildCashDrawerInstruction,
  calculateMaxReturnable,
  requiresManagerOverrideForSensitivePosAction,
  shouldRestockSellable,
  shouldOpenCashDrawerOnCashSale,
  validateReturnQuantity,
  validateSinglePosPayment,
  getRecentlyAddedPosItems,
  sortPosRuntimeItems,
} from "@/features/pos/runtime";
import { buildLocalePath } from "@/lib/auth/paths";
import { appRoutePaths } from "@/lib/routes";
import type { Locale } from "@/lib/i18n";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ItemRecord } from "@/features/catalog/types";
import type { PosReturnReceiptPayload } from "@/features/pos/types";
import type { PostgrestError } from "@supabase/supabase-js";
import { logActionError, logActionStart, logActionSuccess, logSupabaseError } from "@/features/_shared/server/action-logger";
import type { ActionDebugInfo, ActionResult } from "@/features/_shared/types/action-result";

type MutationError = {
  ok?: false;
  status: "error";
  message: string;
  debug?: unknown;
};

type SupabaseClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

const POS_DYNAMIC_ITEM_SELECT =
  CATALOG_ITEM_SELECT;

const dynamicPosProductsSchema = z.object({
  tenantId: z.string().uuid(),
  categoryId: z.string().uuid().nullable().optional(),
  productGroupId: z.string().uuid().nullable().optional(),
  smartGroup: z.enum(["favorites", "daily_specials", "fast_moving", "recently_added"]).nullable().optional(),
  limit: z.number().int().min(1).max(60).default(24),
});

function getKitchenTicketLines(
  lines: Array<{
    itemId: string;
    quantity: number;
    note?: string;
    behaviorMetadata?: { kitchenRequired?: boolean } & Record<string, unknown>;
  }>,
) {
  return lines.filter((line) => line.behaviorMetadata?.kitchenRequired === true);
}

async function createKitchenTicketPlaceholder(params: {
  admin: ReturnType<typeof createSupabaseAdminClient>;
  tenantId: string;
  restaurantOrderId: string;
  salesDocumentId?: string | null;
  tableId?: string | null;
  actorId: string;
  lines: Array<{
    itemId: string;
    quantity: number;
    note?: string;
    behaviorMetadata?: Record<string, unknown>;
  }>;
}) {
  const kitchenLines = getKitchenTicketLines(params.lines);
  if (!kitchenLines.length) return null;

  const { data, error } = await params.admin
    .from("restaurant_kitchen_tickets")
    .insert({
      tenant_id: params.tenantId,
      restaurant_order_id: params.restaurantOrderId,
      source_sales_document_id: params.salesDocumentId ?? null,
      table_id: params.tableId ?? null,
      status: "queued",
      ticket_payload: {
        version: 1,
        lines: kitchenLines,
      },
      created_by: params.actorId,
    })
    .select("id")
    .single();

  if (error) throw error;
  return data?.id as string | undefined;
}
type PosActionContext =
  | { result: ActionResult<never> }
  | {
      supabase: SupabaseClient;
      user: { id: string };
      role: string;
      debug: ActionDebugInfo;
    };

function makeDebug(params: Partial<ActionDebugInfo> & { action: string }): ActionDebugInfo {
  return {
    action: params.action,
    tenantId: params.tenantId,
    userId: params.userId,
    inputSummary: params.inputSummary,
    dbOperation: params.dbOperation,
    table: params.table,
    rowCount: params.rowCount,
    insertedId: params.insertedId,
    timestamp: new Date().toISOString(),
  };
}

function supabaseFailure(
  debug: ActionDebugInfo,
  error: PostgrestError,
  fallback = "Database operation failed.",
  details?: {
    table?: string;
    operation?: string;
    payloadSummary?: Record<string, unknown>;
  },
): ActionResult<never> {
  logSupabaseError({ ...debug, supabaseError: error });
  return {
    ok: false,
    error: error.message || fallback,
    code: error.code,
    details: {
      ...(details ?? {}),
      ...(details?.payloadSummary ? { payloadSummary: details.payloadSummary } : {}),
      supabase: {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      },
    },
    debug,
  };
}

async function getPosActionContext(
  action: string,
  tenantId: string,
  inputSummary: Record<string, unknown>,
): Promise<PosActionContext> {
  const debug = makeDebug({ action, tenantId, inputSummary });

  if (!tenantId) {
    const result = {
      ok: false,
      error: "Missing tenantId",
      code: "missing-tenant",
      debug,
    } satisfies ActionResult<never>;
    logActionError({ ...debug, error: result.error });
    return { result };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    const result = {
      ok: false,
      error: userError.message,
      code: "auth-user-error",
      debug,
    } satisfies ActionResult<never>;
    logActionError({ ...debug, error: userError.message });
    return { result };
  }

  if (!user) {
    const result = {
      ok: false,
      error: "Missing authenticated user",
      code: "missing-user",
      debug,
    } satisfies ActionResult<never>;
    logActionError({ ...debug, error: result.error });
    return { result };
  }

  const contextDebug = { ...debug, userId: user.id };
  logActionStart(contextDebug);

  const { data: membership, error: membershipError } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("is_active", true)
    .eq("tenant_id", tenantId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError) {
    const result = supabaseFailure(
      { ...contextDebug, dbOperation: "select", table: "tenant_memberships" },
      membershipError,
    );
    return { result };
  }

  if (!membership) {
    const result = {
      ok: false,
      error: "Current user is not a member of the selected tenant.",
      code: "tenant-membership-missing",
      debug: {
        ...contextDebug,
        dbOperation: "select",
        table: "tenant_memberships",
        rowCount: 0,
      },
    } satisfies ActionResult<never>;
    logActionError({ ...result.debug, error: result.error });
    return { result };
  }

  return {
    supabase,
    user,
    role: membership.role as string,
    debug: contextDebug,
  };
}

async function requireActor(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("forbidden");
  }

  const { data: membership, error: membershipError } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("is_active", true)
    .eq("tenant_id", tenantId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError || !membership) {
    throw membershipError ?? new Error("forbidden");
  }

  return {
    user,
    role: membership.role as string,
  };
}

async function assertPosPermission(
  tenantId: string,
  permission: Parameters<typeof hasPosPermission>[1],
) {
  const actor = await requireActor(tenantId);

  if (!hasPosPermission(actor.role, permission)) {
    throw new Error("forbidden");
  }

  return actor;
}

export async function listDynamicPosProductsAction(input: {
  tenantId: string;
  categoryId?: string | null;
  productGroupId?: string | null;
  smartGroup?: "favorites" | "daily_specials" | "fast_moving" | "recently_added" | null;
  limit?: number;
}): Promise<
  | { status: "success"; items: ItemRecord[] }
  | { status: "error"; message: string }
> {
  const parsed = dynamicPosProductsSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error", message: "validation" };
  }

  try {
    await requireActor(parsed.data.tenantId);
    const admin = createSupabaseAdminClient();
    let itemIdsFromGroup: string[] | null = null;

    if (parsed.data.productGroupId) {
      const { data: groupItems, error: groupError } = await admin
        .from("product_group_items")
        .select("item_id")
        .eq("tenant_id", parsed.data.tenantId)
        .eq("product_group_id", parsed.data.productGroupId);
      if (groupError) throw groupError;
      itemIdsFromGroup = (groupItems ?? []).map((entry) => entry.item_id as string);
      if (itemIdsFromGroup.length === 0) {
        return { status: "success", items: [] };
      }
    }

    let query = admin
      .from("catalog_items")
      .select(POS_DYNAMIC_ITEM_SELECT)
      .eq("tenant_id", parsed.data.tenantId)
      .eq("is_active", true)
      .eq("allow_sales_pos", true)
      .eq("show_in_pos", true);

    if (parsed.data.categoryId) {
      query = query.or(
        `category_id.eq.${parsed.data.categoryId},subcategory_id.eq.${parsed.data.categoryId}`,
      );
    }
    if (itemIdsFromGroup) {
      query = query.in("id", itemIdsFromGroup);
    }
    if (parsed.data.smartGroup === "favorites") {
      query = query.eq("is_pos_favorite", true);
    }
    if (parsed.data.smartGroup === "daily_specials") {
      query = query.eq("is_daily_special", true);
    }

    const { data: items, error: itemError } = await query
      .order("is_pos_pinned", { ascending: false })
      .order("is_pos_favorite", { ascending: false })
      .order("is_daily_special", { ascending: false })
      .order("pos_sort_order", { ascending: true, nullsFirst: false })
      .order("sku")
      .limit(parsed.data.limit);
    if (itemError) throw itemError;

    let resultItems = (items ?? []) as ItemRecord[];
    if (parsed.data.smartGroup === "fast_moving") {
      const { data: posLines, error: posLineError } = await admin
        .from("invoice_lines")
        .select("item_id, quantity, invoice:invoices!inner(sales_channel)")
        .eq("tenant_id", parsed.data.tenantId)
        .not("item_id", "is", null)
        .eq("invoice.sales_channel", "pos");
      if (posLineError) throw posLineError;
      const salesCountByItemId = new Map<string, number>();
      for (const line of posLines ?? []) {
        const itemId = line.item_id as string | null;
        if (!itemId) continue;
        salesCountByItemId.set(
          itemId,
          (salesCountByItemId.get(itemId) ?? 0) + Number(line.quantity ?? 0),
        );
      }
      resultItems = resultItems
        .map((item) => ({
          ...item,
          pos_sales_count: salesCountByItemId.get(item.id) ?? 0,
        }))
        .filter((item) => Number(item.pos_sales_count ?? 0) > 0)
        .sort(
          (first, second) =>
            Number(second.pos_sales_count ?? 0) -
            Number(first.pos_sales_count ?? 0),
        )
        .slice(0, parsed.data.limit);
    }
    if (parsed.data.smartGroup === "recently_added") {
      resultItems = getRecentlyAddedPosItems(resultItems, parsed.data.limit);
    } else if (parsed.data.smartGroup !== "fast_moving") {
      resultItems = sortPosRuntimeItems(resultItems, "en").slice(
        0,
        parsed.data.limit,
      );
    }

    return { status: "success", items: resultItems };
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error ? error.message : "dynamic-products-failed",
    };
  }
}

function checkboxValue(formData: FormData, key: string) {
  return formData.get(key) === "on";
}

function nullableUuidFormValue(formData: FormData, key: string) {
  const value = String(formData.get(key) ?? "").trim();
  return value ? value : null;
}

function readTerminalFormValues(formData: FormData): PosTerminalFormValues {
  return {
    terminalId: nullableUuidFormValue(formData, "terminalId") ?? undefined,
    name: String(formData.get("name") ?? ""),
    code: String(formData.get("code") ?? ""),
    branchId: String(formData.get("branchId") ?? ""),
    defaultInventoryLocationId: nullableUuidFormValue(
      formData,
      "defaultInventoryLocationId",
    ),
    assignedLayoutId: nullableUuidFormValue(formData, "assignedLayoutId"),
    requireOpenSession: checkboxValue(formData, "requireOpenSession"),
    isActive: checkboxValue(formData, "isActive"),
    receiptPrinterEnabled: checkboxValue(formData, "receiptPrinterEnabled"),
    receiptPaperWidth:
      String(formData.get("receiptPaperWidth") ?? "80mm") === "58mm"
        ? "58mm"
        : "80mm",
    cashDrawerEnabled: checkboxValue(formData, "cashDrawerEnabled"),
    openDrawerOnCashSale: checkboxValue(formData, "openDrawerOnCashSale"),
    barcodeScannerEnabled: checkboxValue(formData, "barcodeScannerEnabled"),
    scannerMode: "keyboard_input",
  };
}

async function upsertTerminalDeviceConfig(params: {
  tenantId: string;
  terminalId: string;
  deviceType: "receipt_printer" | "cash_drawer" | "barcode_scanner";
  isEnabled: boolean;
  config: Record<string, unknown>;
}) {
  const admin = createSupabaseAdminClient();
  const { data: existing, error: fetchError } = await admin
    .from("pos_terminal_device_configs")
    .select("id")
    .eq("tenant_id", params.tenantId)
    .eq("terminal_id", params.terminalId)
    .eq("device_type", params.deviceType)
    .maybeSingle();

  if (fetchError) throw fetchError;

  if (existing?.id) {
    const { error } = await admin
      .from("pos_terminal_device_configs")
      .update({
        is_enabled: params.isEnabled,
        config: params.config,
      })
      .eq("id", existing.id);
    if (error) throw error;
    return;
  }

  const { error } = await admin.from("pos_terminal_device_configs").insert({
    tenant_id: params.tenantId,
    terminal_id: params.terminalId,
    device_type: params.deviceType,
    is_enabled: params.isEnabled,
    config: params.config,
  });
  if (error) throw error;
}

export async function savePosTerminalAction(params: {
  locale: Locale;
  tenantId: string;
  formData: FormData;
}) {
  const parsed = posTerminalFormSchema.safeParse(
    readTerminalFormValues(params.formData),
  );
  if (!parsed.success) {
    return { status: "error" as const, message: "validation" };
  }

  const actor = await assertPosPermission(params.tenantId, "manage_terminals");
  const admin = createSupabaseAdminClient();
  const config = {
    assignedLayoutId: parsed.data.assignedLayoutId,
    receiptPrinter: {
      enabled: parsed.data.receiptPrinterEnabled,
      paperWidth: parsed.data.receiptPaperWidth,
    },
    cashDrawer: {
      enabled: parsed.data.cashDrawerEnabled,
      openOnCashSale: parsed.data.openDrawerOnCashSale,
    },
    barcodeScanner: {
      enabled: parsed.data.barcodeScannerEnabled,
      mode: parsed.data.scannerMode,
    },
    posDelivery: {
      mode: "browser",
      pwaReady: true,
      hardwareBridge: "future",
    },
  };

  const payload = {
    tenant_id: params.tenantId,
    branch_id: parsed.data.branchId,
    code: parsed.data.code,
    name: parsed.data.name,
    default_inventory_location_id:
      parsed.data.defaultInventoryLocationId ?? null,
    require_open_session: parsed.data.requireOpenSession,
    is_active: parsed.data.isActive,
    config,
  };

  const { data: terminal, error } = parsed.data.terminalId
    ? await admin
        .from("pos_terminals")
        .update(payload)
        .eq("tenant_id", params.tenantId)
        .eq("id", parsed.data.terminalId)
        .select("id")
        .single()
    : await admin
        .from("pos_terminals")
        .insert(payload)
        .select("id")
        .single();

  if (error || !terminal) {
    return {
      status: "error" as const,
      message: error?.message ?? "save-terminal-failed",
    };
  }

  await Promise.all([
    upsertTerminalDeviceConfig({
      tenantId: params.tenantId,
      terminalId: terminal.id,
      deviceType: "receipt_printer",
      isEnabled: parsed.data.receiptPrinterEnabled,
      config: { paperWidth: parsed.data.receiptPaperWidth },
    }),
    upsertTerminalDeviceConfig({
      tenantId: params.tenantId,
      terminalId: terminal.id,
      deviceType: "cash_drawer",
      isEnabled: parsed.data.cashDrawerEnabled,
      config: { openOnCashSale: parsed.data.openDrawerOnCashSale },
    }),
    upsertTerminalDeviceConfig({
      tenantId: params.tenantId,
      terminalId: terminal.id,
      deviceType: "barcode_scanner",
      isEnabled: parsed.data.barcodeScannerEnabled,
      config: { mode: parsed.data.scannerMode },
    }),
    admin.from("activity_log").insert({
      tenant_id: params.tenantId,
      entity_type: "pos_terminal",
      entity_id: terminal.id,
      action_type: parsed.data.terminalId
        ? "pos_terminal_updated"
        : "pos_terminal_created",
      actor_id: actor.user.id,
      metadata: { code: parsed.data.code, browser_based: true },
    }),
  ]);

  revalidatePath(buildLocalePath(params.locale, "/pos"));
  revalidatePath(buildLocalePath(params.locale, "/pos/terminals"));
  redirect(buildLocalePath(params.locale, "/pos/terminals"));
}

export async function togglePosTerminalActiveAction(params: {
  locale: Locale;
  tenantId: string;
  terminalId: string;
  isActive: boolean;
}) {
  await assertPosPermission(params.tenantId, "manage_terminals");
  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("pos_terminals")
    .update({ is_active: params.isActive })
    .eq("tenant_id", params.tenantId)
    .eq("id", params.terminalId);

  if (error) {
    return { status: "error" as const, message: error.message };
  }

  revalidatePath(buildLocalePath(params.locale, "/pos"));
  revalidatePath(buildLocalePath(params.locale, "/pos/terminals"));
  return { status: "success" as const };
}

export async function requireManagerPermission(params: {
  tenantId: string;
  action:
    | "cash_refund"
    | "cancel_held_sale"
    | "manual_price_override"
    | "high_discount"
    | "manual_drawer_open";
  entityType?: string;
  entityId?: string | null;
}) {
  const actor = await requireActor(params.tenantId);
  const requiredPermission =
    params.action === "cash_refund"
      ? "refund_pos_sale"
      : params.action === "manual_drawer_open"
        ? "open_cash_drawer_manual"
        : params.action === "manual_price_override"
          ? "override_price_pos"
          : params.action === "high_discount"
            ? "apply_manual_discount_pos"
            : "sell_at_terminal";

  if (hasPosPermission(actor.role, requiredPermission)) {
    return { status: "success" as const, actor };
  }

  await createSupabaseAdminClient().from("activity_log").insert({
    tenant_id: params.tenantId,
    entity_type: params.entityType ?? "pos_restricted_action",
    entity_id: params.entityId ?? null,
    action_type: "manager_approval_required",
    actor_id: actor.user.id,
    metadata: { action: params.action },
  });

  return {
    status: "error" as const,
    message: "manager-approval-required",
  };
}

async function validateOpenTerminalSession(params: {
  admin: ReturnType<typeof createSupabaseAdminClient>;
  tenantId: string;
  terminalId: string;
  registerSessionId?: string | null;
  requireSession: boolean;
}) {
  if (params.requireSession && !params.registerSessionId) {
    return { valid: false as const, message: "open-session-required" };
  }

  if (!params.registerSessionId) return { valid: true as const };

  const { data: session, error } = await params.admin
    .from("pos_register_sessions")
    .select("id, terminal_id, status")
    .eq("tenant_id", params.tenantId)
    .eq("id", params.registerSessionId)
    .maybeSingle();

  if (
    error ||
    !session ||
    session.terminal_id !== params.terminalId ||
    session.status !== "open"
  ) {
    return { valid: false as const, message: "open-session-required" };
  }

  return { valid: true as const };
}

export async function openRegisterSessionAction(params: {
  locale: Locale;
  tenantId: string;
  values: OpenRegisterSessionValues;
}) {
  try {
    const action = "openRegisterSessionAction";
    const parsed = openRegisterSessionSchema.safeParse(params.values);
    if (!parsed.success) {
      const debug = makeDebug({
        action,
        tenantId: params.tenantId,
        inputSummary: {
          terminalId: params.values.terminalId,
          openingCashAmount: params.values.openingCashAmount,
          note: params.values.note ? "[provided]" : "[empty]",
        },
      });
      const result = {
        ok: false,
        error: "Validation failed",
        code: "validation",
        details: parsed.error.flatten(),
        debug,
      } satisfies ActionResult<never>;
      logActionError({ ...debug, error: result.error });
      return result;
    }

    const context = await getPosActionContext(action, params.tenantId, {
      terminalId: parsed.data.terminalId,
      openingCashAmount: parsed.data.openingCashAmount,
      note: parsed.data.note ? "[provided]" : "[empty]",
    });
    if ("result" in context) {
      return context.result;
    }
    if (!hasPosPermission(context.role, "open_register_session")) {
      const result = {
        ok: false,
        error: "Forbidden",
        code: "forbidden",
        debug: context.debug,
      } satisfies ActionResult<never>;
      logActionError({ ...context.debug, error: result.error });
      return result;
    }

    const supabase = context.supabase;
    const openingCashAmount = Number(parsed.data.openingCashAmount);
    if (!Number.isFinite(openingCashAmount) || openingCashAmount < 0) {
      const result = {
        ok: false,
        error: "Opening cash amount must be zero or greater.",
        code: "invalid-opening-cash",
        debug: context.debug,
      } satisfies ActionResult<never>;
      logActionError({ ...context.debug, error: result.error });
      return result;
    }

    const terminalDebug = {
      ...context.debug,
      dbOperation: "select",
      table: "pos_terminals",
      inputSummary: {
        ...context.debug.inputSummary,
        terminalId: parsed.data.terminalId,
      },
    };
    logActionStart(terminalDebug);
    const { data: terminal, error: terminalError } = await supabase
      .from("pos_terminals")
      .select(
        "id, tenant_id, branch_id, code, name, is_active, require_open_session, default_inventory_location_id, config",
      )
      .eq("tenant_id", params.tenantId)
      .eq("id", parsed.data.terminalId)
      .maybeSingle();

    if (terminalError) {
      return supabaseFailure(
        terminalDebug,
        terminalError,
        "Could not open register session.",
        { table: "pos_terminals", operation: "select" },
      );
    }

    if (!terminal) {
      const result = {
        ok: false,
        error: "POS terminal not found.",
        code: "terminal-not-found",
        debug: terminalDebug,
      } satisfies ActionResult<never>;
      logActionError({ ...terminalDebug, error: result.error });
      return result;
    }

    if (!terminal.is_active) {
      const result = {
        ok: false,
        error: "POS terminal is inactive.",
        code: "terminal-inactive",
        debug: { ...terminalDebug, insertedId: terminal.id },
      } satisfies ActionResult<never>;
      logActionError({ ...result.debug, error: result.error });
      return result;
    }

    if (!terminal.branch_id) {
      const result = {
        ok: false,
        error: "POS terminal has no branch assigned.",
        code: "terminal-missing-branch",
        debug: { ...terminalDebug, insertedId: terminal.id },
      } satisfies ActionResult<never>;
      logActionError({ ...result.debug, error: result.error });
      return result;
    }

    const branchDebug = {
      ...context.debug,
      dbOperation: "select",
      table: "branches",
      insertedId: terminal.branch_id,
    };
    logActionStart(branchDebug);
    const { data: branch, error: branchError } = await supabase
      .from("branches")
      .select("id, code, name, is_default")
      .eq("tenant_id", params.tenantId)
      .eq("id", terminal.branch_id)
      .maybeSingle();

    if (branchError) {
      return supabaseFailure(
        branchDebug,
        branchError,
        "Could not resolve POS terminal branch.",
        { table: "branches", operation: "select" },
      );
    }

    if (!branch) {
      const result = {
        ok: false,
        error: "POS terminal branch not found.",
        code: "terminal-branch-not-found",
        debug: branchDebug,
      } satisfies ActionResult<never>;
      logActionError({ ...branchDebug, error: result.error });
      return result;
    }

    const sessionCheckDebug = {
      ...context.debug,
      dbOperation: "select",
      table: "pos_register_sessions",
      insertedId: terminal.id,
    };
    logActionStart(sessionCheckDebug);
    const { data: openSession, error: openSessionError } = await supabase
      .from("pos_register_sessions")
      .select("id, terminal_id, status")
      .eq("tenant_id", params.tenantId)
      .eq("terminal_id", terminal.id)
      .eq("status", "open")
      .maybeSingle();

    if (openSessionError) {
      return supabaseFailure(
        sessionCheckDebug,
        openSessionError,
        "Could not verify existing register sessions.",
        { table: "pos_register_sessions", operation: "select" },
      );
    }

    if (openSession) {
      const result = {
        ok: false,
        error: "This terminal already has an open register session.",
        code: "open-session-exists",
        debug: { ...sessionCheckDebug, insertedId: openSession.id },
      } satisfies ActionResult<never>;
      logActionError({ ...result.debug, error: result.error });
      return result;
    }

    const { data: tenant, error: tenantError } = await supabase
      .from("tenants")
      .select("id, default_currency")
      .eq("id", params.tenantId)
      .maybeSingle();

    if (tenantError) {
      return supabaseFailure(
        {
          ...context.debug,
          dbOperation: "select",
          table: "tenants",
        },
        tenantError,
        "Could not load tenant currency.",
        {
          table: "tenants",
          operation: "select",
          payloadSummary: { tenantId: params.tenantId },
        },
      );
    }

    const sessionPayload = {
      tenant_id: params.tenantId,
      branch_id: terminal.branch_id,
      terminal_id: terminal.id,
      opened_by: context.user.id,
      opening_cash_amount: openingCashAmount,
      status: "open" as const,
      notes: parsed.data.note || null,
    };
    const sessionInsertDebug = {
      ...context.debug,
      dbOperation: "insert",
      table: "pos_register_sessions",
      inputSummary: {
        terminalId: terminal.id,
        branchId: terminal.branch_id,
        openingCashAmount,
        note: parsed.data.note ? "[provided]" : "[empty]",
      },
    };
    logActionStart(sessionInsertDebug);
    const { data: session, error: sessionError } = await supabase
      .from("pos_register_sessions")
      .insert(sessionPayload)
      .select("id, tenant_id, branch_id, terminal_id, status, opening_cash_amount")
      .single();

    if (sessionError || !session) {
      if (sessionError) {
        return supabaseFailure(
          sessionInsertDebug,
          sessionError,
          "Could not open register session.",
          {
            table: "pos_register_sessions",
            operation: "insert",
            payloadSummary: {
              tenantId: params.tenantId,
              terminalId: terminal.id,
              branchId: terminal.branch_id,
              openingCashAmount,
            },
          },
        );
      }
      const result = {
        ok: false,
        error: "Could not open register session.",
        code: "open-session-missing-result",
        debug: sessionInsertDebug,
      } satisfies ActionResult<never>;
      logActionError({ ...sessionInsertDebug, error: result.error });
      return result;
    }

    const verifySessionDebug = {
      ...context.debug,
      dbOperation: "select",
      table: "pos_register_sessions",
      insertedId: session.id,
    };
    logActionStart(verifySessionDebug);
    const { data: verifySession, error: verifyError } = await supabase
      .from("pos_register_sessions")
      .select("id, tenant_id, terminal_id, status")
      .eq("id", session.id)
      .eq("tenant_id", params.tenantId)
      .single();

    if (verifyError || !verifySession) {
      const result = {
        ok: false,
        error:
          "Register session was inserted but could not be read back. Check RLS select policy or tenant_id.",
        code: verifyError?.code ?? "register-session-verify-failed",
        details: verifyError
          ? {
              table: "pos_register_sessions",
              operation: "select",
              supabase: {
                message: verifyError.message,
                code: verifyError.code,
                details: verifyError.details,
                hint: verifyError.hint,
              },
            }
          : {
              table: "pos_register_sessions",
              operation: "select",
            },
        debug: verifySessionDebug,
      } satisfies ActionResult<never>;
      logActionError({ ...verifySessionDebug, error: result.error });
      return result;
    }

    const cashMovementPayload = {
      tenant_id: params.tenantId,
      branch_id: terminal.branch_id,
      terminal_id: terminal.id,
      register_session_id: session.id,
      movement_type: "opening_float" as const,
      amount: openingCashAmount,
      currency_code: tenant?.default_currency ?? "CHF",
      performed_by: context.user.id,
      reason: parsed.data.note || null,
    };
    const movementInsertDebug = {
      ...context.debug,
      dbOperation: "insert",
      table: "pos_cash_movements",
      insertedId: session.id,
      inputSummary: {
        terminalId: terminal.id,
        registerSessionId: session.id,
        openingCashAmount,
        currencyCode: tenant?.default_currency ?? "CHF",
      },
    };
    logActionStart(movementInsertDebug);
    const { data: movement, error: movementError } = await supabase
      .from("pos_cash_movements")
      .insert(cashMovementPayload)
      .select(
        "id, tenant_id, branch_id, terminal_id, register_session_id, movement_type, amount, currency_code",
      )
      .single();

    if (movementError || !movement) {
      if (movementError) {
        return supabaseFailure(
          movementInsertDebug,
          movementError,
          "Could not record opening cash movement.",
          {
            table: "pos_cash_movements",
            operation: "insert",
            payloadSummary: {
              tenantId: params.tenantId,
              terminalId: terminal.id,
              branchId: terminal.branch_id,
              registerSessionId: session.id,
              openingCashAmount,
              currencyCode: tenant?.default_currency ?? "CHF",
            },
          },
        );
      }
      const result = {
        ok: false,
        error: "Could not record opening cash movement.",
        code: "opening-cash-movement-missing-result",
        debug: movementInsertDebug,
      } satisfies ActionResult<never>;
      logActionError({ ...movementInsertDebug, error: result.error });
      return result;
    }

    const activityResult = await supabase.from("activity_log").insert({
      tenant_id: params.tenantId,
      entity_type: "pos_register_session",
      entity_id: session.id,
      action_type: "register_opened",
      actor_id: context.user.id,
      metadata: {
        terminal_id: terminal.id,
        branch_id: terminal.branch_id,
        currency_code: movement.currency_code,
        opening_cash_amount: openingCashAmount,
      },
    });

    if (activityResult.error) {
      logSupabaseError({
        ...context.debug,
        dbOperation: "insert",
        table: "activity_log",
        supabaseError: activityResult.error,
      });
    }

    revalidatePath(buildLocalePath(params.locale, "/pos"));
    revalidatePath(
      buildLocalePath(params.locale, `/pos/terminal/${parsed.data.terminalId}`),
    );
    const finalDebug = {
      ...context.debug,
      dbOperation: "insert",
      table: "pos_register_sessions",
      insertedId: session.id,
      rowCount: 1,
      inputSummary: {
        terminalId: terminal.id,
        branchId: branch.id,
        sessionId: session.id,
        cashMovementId: movement.id,
        openingCashAmount,
        currencyCode: movement.currency_code,
      },
    };
    logActionSuccess(finalDebug);
    return {
      ok: true,
      data: { sessionId: session.id },
      debug: finalDebug,
    } satisfies ActionResult<{ sessionId: string }>;
  } catch (error) {
    const debug = makeDebug({
      action: "openRegisterSessionAction",
      tenantId: params.tenantId,
      inputSummary: {
        terminalId: params.values.terminalId,
        openingCashAmount: params.values.openingCashAmount,
      },
    });
    const result = {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Could not open register session.",
      code: "open-session-failed",
      debug,
    } satisfies ActionResult<never>;
    logActionError({ ...debug, error: result.error });
    return result;
  }
}

export async function closeRegisterSessionAction(params: {
  locale: Locale;
  tenantId: string;
  terminalId: string;
  values: CloseRegisterSessionValues;
}) {
  try {
    const action = "closeRegisterSessionAction";
    const parsed = closeRegisterSessionSchema.safeParse(params.values);
    if (!parsed.success) {
      const debug = makeDebug({
        action,
        tenantId: params.tenantId,
        inputSummary: {
          terminalId: params.terminalId,
          sessionId: params.values.sessionId,
          countedCashAmount: params.values.countedCashAmount,
          note: params.values.note ? "[provided]" : "[empty]",
        },
      });
      const result = {
        ok: false,
        error: "Validation failed",
        code: "validation",
        details: parsed.error.flatten(),
        debug,
      } satisfies ActionResult<never>;
      logActionError({ ...debug, error: result.error });
      return result;
    }

    const context = await getPosActionContext(action, params.tenantId, {
      terminalId: params.terminalId,
      sessionId: parsed.data.sessionId,
      countedCashAmount: parsed.data.countedCashAmount,
      note: parsed.data.note ? "[provided]" : "[empty]",
    });
    if ("result" in context) {
      return context.result;
    }
    if (!hasPosPermission(context.role, "close_register_session")) {
      const result = {
        ok: false,
        error: "Forbidden",
        code: "forbidden",
        debug: context.debug,
      } satisfies ActionResult<never>;
      logActionError({ ...context.debug, error: result.error });
      return result;
    }

    const admin = createSupabaseAdminClient();

    const { data, error } = await admin.rpc("close_pos_register_session", {
      p_tenant_id: params.tenantId,
      p_session_id: parsed.data.sessionId,
      p_actor_id: context.user.id,
      p_counted_cash_amount: parsed.data.countedCashAmount,
      p_note: parsed.data.note || null,
    });

    if (error || !data) {
      const debug = {
        ...context.debug,
        dbOperation: "rpc",
        table: "pos_register_sessions",
      };
      if (error) {
        return supabaseFailure(debug, error, "Unable to close register session.");
      }
      const result = {
        ok: false,
        error: "Unable to close register session.",
        code: "close-session-missing-result",
        debug,
      } satisfies ActionResult<never>;
      logActionError({ ...debug, error: result.error });
      return result;
    }

    revalidatePath(buildLocalePath(params.locale, "/pos"));
    revalidatePath(
      buildLocalePath(params.locale, `/pos/terminal/${params.terminalId}`),
    );
    logActionSuccess({ ...context.debug, dbOperation: "rpc", table: "pos_register_sessions", rowCount: 1 });
    return {
      ok: true,
      data: { summary: data },
      debug: {
        ...context.debug,
        dbOperation: "rpc",
        table: "pos_register_sessions",
        rowCount: 1,
      },
    } satisfies ActionResult<{ summary: unknown }>;
  } catch (error) {
    const debug = makeDebug({
      action: "closeRegisterSessionAction",
      tenantId: params.tenantId,
      inputSummary: {
        terminalId: params.terminalId,
        sessionId: params.values.sessionId,
        countedCashAmount: params.values.countedCashAmount,
      },
    });
    const result = {
      ok: false,
      error: error instanceof Error ? error.message : "Unable to close register session.",
      code: "close-session-failed",
      debug,
    } satisfies ActionResult<never>;
    logActionError({ ...debug, error: result.error });
    return result;
  }
}

export async function completePosSaleAction(params: {
  locale: Locale;
  tenantId: string;
  values: CompletePosSaleValues;
}) {
  try {
    const parsed = completePosSaleSchema.safeParse(params.values);
    if (!parsed.success)
      return {
        ok: false as const,
        status: "error",
        message: "validation",
        debug:
          process.env.NODE_ENV === "development"
            ? parsed.error.flatten()
            : undefined,
      };

    const actor = await assertPosPermission(
      params.tenantId,
      "sell_at_terminal",
    );
    const terminal = await getPosTerminalById(
      params.tenantId,
      parsed.data.terminalId,
    );
    if (!terminal || !terminal.is_active) {
      return {
        ok: false as const,
        status: "error",
        message: "terminal-not-found",
      } satisfies MutationError;
    }
    if (terminal.require_open_session && !parsed.data.registerSessionId) {
      return {
        ok: false as const,
        status: "error",
        message: "open-session-required",
      } satisfies MutationError;
    }
    const admin = createSupabaseAdminClient();
    const restaurantContext = parsed.data.restaurantContext;
    if (restaurantContext?.serviceMode === "dine_in" && !restaurantContext.tableId) {
      return {
        ok: false as const,
        status: "error",
        message: "table-required",
      } satisfies MutationError;
    }
    if (restaurantContext?.tableId) {
      const { data: table, error: tableError } = await admin
        .from("restaurant_tables")
        .select("id, hall:restaurant_halls!inner(branch_id)")
        .eq("tenant_id", params.tenantId)
        .eq("id", restaurantContext.tableId)
        .maybeSingle();
      const hall = Array.isArray(table?.hall) ? table?.hall[0] : table?.hall;
      const tableBranchId = hall?.branch_id ?? null;
      if (
        tableError ||
        !table ||
        (tableBranchId && tableBranchId !== terminal.branch_id)
      ) {
        return {
          ok: false as const,
          status: "error",
          message: "table-not-found",
        } satisfies MutationError;
      }
    }

    const pricing = await getPosPricingLookups({
      tenantId: params.tenantId,
      customerId: parsed.data.customerId,
      itemIds: parsed.data.lines.map((line) => line.itemId),
    });

    const resolvedLines = buildPosResolvedLines({
      lines: parsed.data.lines,
      items: pricing.items,
      taxes: pricing.taxes,
      customer: pricing.customer,
      customerItemPrices: pricing.customerItemPrices,
      customerGroupItemPrices: pricing.customerGroupItemPrices,
      discountRules: pricing.discountRules,
      locale: parsed.data.locale,
      defaultLocationId: terminal.default_inventory_location_id,
    });

    for (const line of resolvedLines) {
      const behaviorValidation = validatePosBehaviorMetadata({
        item: line.item,
        metadata: line.behaviorMetadata,
        quantity: line.quantity,
      });
      if (!behaviorValidation.valid) {
        return {
          ok: false as const,
          status: "error",
          message: behaviorValidation.reason,
        } satisfies MutationError;
      }
    }

    if (
      resolvedLines.some((line) => line.manualUnitPrice) &&
      !hasPosPermission(actor.role, "override_price_pos")
    ) {
      return {
        ok: false as const,
        status: "error",
        message: "price-override-forbidden",
      } satisfies MutationError;
    }

    if (
      resolvedLines.some(
        (line) => line.manualDiscount || Number(line.discountValue) > 0,
      ) &&
      !hasPosPermission(actor.role, "apply_manual_discount_pos")
    ) {
      return {
        ok: false as const,
        status: "error",
        message: "discount-override-forbidden",
      } satisfies MutationError;
    }

    const { calculatedLines, summary } = calculatePosTotals(resolvedLines);
    if (parsed.data.payments.length !== 1) {
      return {
        ok: false as const,
        status: "error",
        message: "single-payment-required",
      } satisfies MutationError;
    }
    const paymentValidation = validateSinglePosPayment({
      payment: parsed.data.payments[0],
      total: summary.total,
    });

    if (!paymentValidation.valid) {
      return {
        ok: false as const,
        status: "error",
        message: paymentValidation.reason,
      } satisfies MutationError;
    }

    const paymentSummary = calculatePosPaymentSummary(
      [
        {
          amount: paymentValidation.paid,
          tenderedAmount: paymentValidation.tendered,
        },
      ],
      summary.total,
    );

    if (paymentSummary.remaining > 0) {
      return {
        ok: false as const,
        status: "error",
        message: "insufficient-payment",
      } satisfies MutationError;
    }

    const [{ data: tenant }, { data: branch }] = await Promise.all([
      admin
        .from("tenants")
        .select(
          "id, name, email, phone, website, address_line1, address_line2, city, postal_code, country",
        )
        .eq("id", params.tenantId)
        .maybeSingle(),
      admin
        .from("branches")
        .select("id, code, name")
        .eq("tenant_id", params.tenantId)
        .eq("id", terminal.branch_id)
        .maybeSingle(),
    ]);
    const taxSummary = calculatedLines.reduce<Record<string, number>>(
      (summaryByRate, line) => {
        const key = `${line.taxRate}%`;
        summaryByRate[key] = Number(
          ((summaryByRate[key] ?? 0) + line.lineTaxAmount).toFixed(2),
        );
        return summaryByRate;
      },
      {},
    );
    const { data, error } = await admin.rpc("complete_pos_sale", {
      p_tenant_id: params.tenantId,
      p_terminal_id: parsed.data.terminalId,
      p_register_session_id: parsed.data.registerSessionId,
      p_actor_id: actor.user.id,
      p_customer_id: pricing.customer?.id ?? null,
      p_locale_code: parsed.data.locale,
      p_note: parsed.data.note || null,
      p_lines: resolvedLines.map((line, index) => ({
        sort_order: index,
        item_id: line.itemId,
        description: line.description,
        quantity: line.quantity,
        unit_snapshot: line.unitSnapshot,
        unit_price: line.unitPrice,
        discount_type: line.discountType,
        discount_value: line.discountValue,
        tax_profile_id: line.taxProfile?.id ?? null,
        tax_rate: line.taxRate,
        line_subtotal: calculatedLines[index]?.lineSubtotal ?? 0,
        line_discount_amount: calculatedLines[index]?.lineDiscountAmount ?? 0,
        line_tax_amount: calculatedLines[index]?.lineTaxAmount ?? 0,
        line_total: calculatedLines[index]?.lineTotal ?? 0,
        source_inventory_location_id: line.sourceInventoryLocationId ?? null,
        metadata: {
          note: line.note ?? null,
          behavior: line.behaviorMetadata ?? {},
          price_source: line.priceSource,
          discount_source: line.discountSource,
          track_inventory: line.item.track_inventory,
        },
      })),
      p_payments: parsed.data.payments.map((payment) => ({
        payment_method: payment.method,
        amount: paymentValidation.paid,
        tendered_amount: paymentValidation.tendered,
        reference: payment.reference ?? null,
      })),
      p_totals: {
        subtotal: summary.subtotal,
        discount: summary.discount,
        tax: summary.tax,
        total: summary.total,
        paid: paymentSummary.paid,
        change_due: paymentSummary.changeDue,
      },
      p_receipt_snapshot: {
        locale_code: parsed.data.locale,
        company: {
          id: tenant?.id ?? params.tenantId,
          name: tenant?.name ?? "Company",
          email: tenant?.email ?? null,
          phone: tenant?.phone ?? null,
          website: tenant?.website ?? null,
          address: {
            line1: tenant?.address_line1 ?? null,
            line2: tenant?.address_line2 ?? null,
            city: tenant?.city ?? null,
            postalCode: tenant?.postal_code ?? null,
            country: tenant?.country ?? null,
          },
        },
        branch: {
          id: branch?.id ?? terminal.branch_id,
          code: branch?.code ?? null,
          name: branch?.name ?? terminal.branch_id,
          address: {
            line1: tenant?.address_line1 ?? null,
            line2: tenant?.address_line2 ?? null,
            city: tenant?.city ?? null,
            postalCode: tenant?.postal_code ?? null,
            country: tenant?.country ?? null,
          },
          contact: {
            email: tenant?.email ?? null,
            phone: tenant?.phone ?? null,
          },
        },
        terminal: {
          id: terminal.id,
          code: terminal.code,
          name: terminal.name,
        },
        cashier: {
          userId: actor.user.id,
          email: actor.user.email ?? null,
        },
        customer: pricing.customer
          ? {
              id: pricing.customer.id,
              displayName: pricing.customer.display_name,
            }
          : null,
        labels: {
          receipt_title:
            parsed.data.locale === "de"
              ? "Kassenbon"
              : parsed.data.locale === "fr"
                ? "Ticket"
                : "Receipt",
          cashier:
            parsed.data.locale === "de"
              ? "Kassierer"
              : parsed.data.locale === "fr"
                ? "Caissier"
                : "Cashier",
          terminal: "Terminal",
          customer:
            parsed.data.locale === "de"
              ? "Kunde"
              : parsed.data.locale === "fr"
                ? "Client"
                : "Customer",
          payment:
            parsed.data.locale === "de"
              ? "Zahlung"
              : parsed.data.locale === "fr"
                ? "Paiement"
                : "Payment",
          change_due:
            parsed.data.locale === "de"
              ? "Rueckgeld"
              : parsed.data.locale === "fr"
                ? "Monnaie"
                : "Change due",
          subtotal:
            parsed.data.locale === "de"
              ? "Zwischensumme"
              : parsed.data.locale === "fr"
                ? "Sous-total"
                : "Subtotal",
          tax:
            parsed.data.locale === "de"
              ? "Steuer"
              : parsed.data.locale === "fr"
                ? "Taxe"
                : "Tax",
          total: "Total",
        },
        payments: parsed.data.payments.map((payment) => ({
          ...payment,
          amount: paymentValidation.paid,
          tenderedAmount: paymentValidation.tendered,
        })),
        taxSummary,
        totals: {
          subtotal: summary.subtotal,
          discount: summary.discount,
          tax: summary.tax,
          total: summary.total,
          paid: paymentSummary.paid,
          changeDue: paymentSummary.changeDue,
        },
        footerText: "Thank you for your purchase.",
      },
    });

    if (error || !data) {
      return {
        ok: false as const,
        status: "error",
        message: "sale-failed",
        debug: process.env.NODE_ENV === "development" ? error : undefined,
      } satisfies MutationError;
    }

    let restaurantOrderId = restaurantContext?.restaurantOrderId ?? null;
    let kitchenTicketId: string | null = null;
    if (restaurantContext) {
      const cartPayload = {
        lines: parsed.data.lines,
        customerId: parsed.data.customerId ?? null,
        note: restaurantContext.orderNote || null,
        serviceMode: restaurantContext.serviceMode,
        tableId: restaurantContext.tableId ?? null,
        totals: {
          subtotal: summary.subtotal,
          discount: summary.discount,
          tax: summary.tax,
          total: summary.total,
        },
      };
      const orderPayload = {
        tenant_id: params.tenantId,
        branch_id: terminal.branch_id,
        terminal_id: terminal.id,
        register_session_id: parsed.data.registerSessionId ?? null,
        table_id: restaurantContext.tableId ?? null,
        customer_id: parsed.data.customerId ?? null,
        service_mode: restaurantContext.serviceMode,
        status: "billed",
        order_note: restaurantContext.orderNote || null,
        cart_payload: cartPayload,
        sales_document_id: data,
        updated_at: new Date().toISOString(),
      };

      const { data: restaurantOrder, error: restaurantOrderError } =
        restaurantOrderId
          ? await admin
              .from("restaurant_orders")
              .update(orderPayload)
              .eq("tenant_id", params.tenantId)
              .eq("id", restaurantOrderId)
              .select("id")
              .single()
          : await admin
              .from("restaurant_orders")
              .insert({
                ...orderPayload,
                opened_by: actor.user.id,
              })
              .select("id")
              .single();

      if (restaurantOrderError || !restaurantOrder) {
        return {
          ok: false as const,
          status: "error",
          message: "restaurant-order-bill-link-failed",
        } satisfies MutationError;
      }

      restaurantOrderId = restaurantOrder.id as string;
      kitchenTicketId =
        (await createKitchenTicketPlaceholder({
          admin,
          tenantId: params.tenantId,
          restaurantOrderId,
          salesDocumentId: data,
          tableId: restaurantContext.tableId ?? null,
          actorId: actor.user.id,
          lines: parsed.data.lines,
        })) ?? null;

      await admin.from("activity_log").insert({
        tenant_id: params.tenantId,
        entity_type: "restaurant_order",
        entity_id: restaurantOrderId,
        action_type: "restaurant_order_billed",
        actor_id: actor.user.id,
        metadata: {
          sales_document_id: data,
          kitchen_ticket_id: kitchenTicketId,
          table_id: restaurantContext.tableId ?? null,
          service_mode: restaurantContext.serviceMode,
        },
      });
    }

    const { data: receiptDocument } = await admin
      .from("invoices")
      .select("document_number, issue_date")
      .eq("tenant_id", params.tenantId)
      .eq("id", data)
      .maybeSingle();

    revalidatePath(buildLocalePath(params.locale, "/pos"));
    revalidatePath(
      buildLocalePath(params.locale, `/pos/terminal/${parsed.data.terminalId}`),
    );
    revalidatePath(buildLocalePath(params.locale, "/sales/payments"));
    revalidatePath(buildLocalePath(params.locale, "/inventory/stock-overview"));
    revalidatePath(buildLocalePath(params.locale, "/reports/stock"));
    revalidatePath(buildLocalePath(params.locale, "/reports/sales"));

    const drawerAction =
      parsed.data.payments[0].method === "cash" &&
      shouldOpenCashDrawerOnCashSale(terminal.config)
        ? buildCashDrawerInstruction(terminal.config)
        : null;

    if (drawerAction) {
      await admin.from("activity_log").insert({
        tenant_id: params.tenantId,
        entity_type: "pos_terminal",
        entity_id: terminal.id,
        action_type: "cash_drawer_open_requested",
        actor_id: actor.user.id,
        metadata: {
          register_session_id: parsed.data.registerSessionId,
          source_document_id: data,
          reason: "Cash sale",
          drawer_action: drawerAction,
        },
      });
    }

    return {
      ok: true as const,
      status: "success" as const,
      salesDocumentId: data,
      restaurantOrderId,
      kitchenTicketId,
      drawerAction,
      receipt: {
        id: data,
        documentNumber: receiptDocument?.document_number ?? null,
        issueDate: receiptDocument?.issue_date ?? null,
        terminal: {
          id: terminal.id,
          code: terminal.code,
          name: terminal.name,
        },
        branchId: terminal.branch_id,
        cashierUserId: actor.user.id,
        lines: calculatedLines.map((line) => ({
          itemId: line.itemId,
          description: line.description,
          quantity: line.quantity,
          unitSnapshot: line.unitSnapshot,
          unitPrice: line.unitPrice,
          lineSubtotal: line.lineSubtotal,
          lineTax: line.lineTaxAmount,
          lineTotal: line.lineTotal,
        })),
        totals: {
          subtotal: summary.subtotal,
          discount: summary.discount,
          tax: summary.tax,
          total: summary.total,
          paid: paymentSummary.paid,
          tendered: paymentSummary.tendered,
          changeDue: paymentSummary.changeDue,
        },
        paymentMethod: parsed.data.payments[0].method,
      },
    };
  } catch (error) {
    return {
      ok: false as const,
      status: "error",
      message: error instanceof Error ? error.message : "sale-failed",
      debug: process.env.NODE_ENV === "development" ? error : undefined,
    } satisfies MutationError;
  }
}

export async function reprintReceiptAction(params: {
  locale: Locale;
  tenantId: string;
  values: ReprintReceiptValues;
}) {
  try {
    const parsed = reprintReceiptSchema.safeParse(params.values);
    if (!parsed.success)
      return { status: "error", message: "validation" } satisfies MutationError;

    const actor = await assertPosPermission(params.tenantId, "reprint_receipt");
    const admin = createSupabaseAdminClient();
    const { error } = await admin.rpc("reprint_pos_receipt", {
      p_tenant_id: params.tenantId,
      p_sales_document_id: parsed.data.salesDocumentId,
      p_actor_id: actor.user.id,
    });

    if (error)
      return {
        status: "error",
        message: "reprint-failed",
      } satisfies MutationError;

    const { data: metadata } = await admin
      .from("pos_sale_metadata")
      .select("payload")
      .eq("tenant_id", params.tenantId)
      .eq("sales_document_id", parsed.data.salesDocumentId)
      .maybeSingle();

    revalidatePath(
      buildLocalePath(
        params.locale,
        `/pos/receipt/${parsed.data.salesDocumentId}`,
      ),
    );
    return {
      status: "success" as const,
      receipt: metadata?.payload ?? null,
    };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "reprint-failed",
    } satisfies MutationError;
  }
}

export async function openCashDrawerAction(params: {
  locale: Locale;
  tenantId: string;
  values: OpenCashDrawerValues;
}) {
  try {
    const parsed = openCashDrawerSchema.safeParse(params.values);
    if (!parsed.success)
      return { status: "error", message: "validation" } satisfies MutationError;

    const actor = await assertPosPermission(
      params.tenantId,
      "open_cash_drawer_manual",
    );
    const admin = createSupabaseAdminClient();
    const terminal = await getPosTerminalById(
      params.tenantId,
      parsed.data.terminalId,
    );
    if (!terminal) {
      return { status: "error", message: "terminal-not-found" } satisfies MutationError;
    }
    if (terminal.config?.allow_manual_open === false) {
      return { status: "error", message: "drawer-open-disabled" } satisfies MutationError;
    }
    if (terminal.config?.manual_open_requires_reason && !parsed.data.reason) {
      return { status: "error", message: "drawer-reason-required" } satisfies MutationError;
    }
    if (terminal.require_open_session && !parsed.data.registerSessionId) {
      return { status: "error", message: "open-session-required" } satisfies MutationError;
    }
    if (parsed.data.registerSessionId) {
      const { data: session, error: sessionError } = await admin
        .from("pos_register_sessions")
        .select("id, terminal_id, status")
        .eq("tenant_id", params.tenantId)
        .eq("id", parsed.data.registerSessionId)
        .maybeSingle();

      if (
        sessionError ||
        !session ||
        session.terminal_id !== terminal.id ||
        session.status !== "open"
      ) {
        return { status: "error", message: "open-session-required" } satisfies MutationError;
      }
    }

    const instruction = buildCashDrawerInstruction(terminal.config);
    const { error } = await admin.from("activity_log").insert({
      tenant_id: params.tenantId,
      entity_type: "pos_terminal",
      entity_id: parsed.data.terminalId,
      action_type: "cash_drawer_open_requested",
      actor_id: actor.user.id,
      metadata: {
        register_session_id: parsed.data.registerSessionId ?? null,
        source_document_id: parsed.data.sourceDocumentId ?? null,
        reason: parsed.data.reason || "Manual drawer open",
        drawer_action: instruction,
      },
    });

    if (error)
      return {
        status: "error",
        message: "drawer-open-failed",
      } satisfies MutationError;

    revalidatePath(
      buildLocalePath(params.locale, `/pos/terminal/${parsed.data.terminalId}`),
    );
    return { status: "success" as const, instruction };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "drawer-open-failed",
    } satisfies MutationError;
  }
}

export async function logReceiptPrintAction(params: {
  locale: Locale;
  tenantId: string;
  values: LogReceiptPrintValues;
}) {
  try {
    const parsed = logReceiptPrintSchema.safeParse(params.values);
    if (!parsed.success)
      return { status: "error", message: "validation" } satisfies MutationError;

    const actor = await assertPosPermission(params.tenantId, "sell_at_terminal");
    const admin = createSupabaseAdminClient();
    const { data: metadata, error: metadataError } = await admin
      .from("pos_sale_metadata")
      .select("id, receipt_printed_at")
      .eq("tenant_id", params.tenantId)
      .eq("sales_document_id", parsed.data.salesDocumentId)
      .maybeSingle();

    if (metadataError || !metadata) {
      return { status: "error", message: "receipt-not-found" } satisfies MutationError;
    }

    const now = new Date().toISOString();
    const { error: updateError } = await admin
      .from("pos_sale_metadata")
      .update({ receipt_printed_at: metadata.receipt_printed_at ?? now })
      .eq("id", metadata.id);

    if (updateError) {
      return { status: "error", message: "print-log-failed" } satisfies MutationError;
    }

    await admin.from("activity_log").insert({
      tenant_id: params.tenantId,
      entity_type: "invoice",
      entity_id: parsed.data.salesDocumentId,
      action_type: "receipt_printed",
      actor_id: actor.user.id,
      metadata: { channel: "browser_print" },
    });

    revalidatePath(
      buildLocalePath(params.locale, `/pos/receipt/${parsed.data.salesDocumentId}`),
    );
    return { status: "success" as const };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "print-log-failed",
    } satisfies MutationError;
  }
}

export async function saveRestaurantOrderAction(params: {
  locale: Locale;
  tenantId: string;
  values: SaveRestaurantOrderValues;
}) {
  try {
    const parsed = saveRestaurantOrderSchema.safeParse(params.values);
    if (!parsed.success)
      return { status: "error", message: "validation" } satisfies MutationError;

    const actor = await assertPosPermission(params.tenantId, "sell_at_terminal");
    const terminal = await getPosTerminalById(
      params.tenantId,
      parsed.data.terminalId,
    );
    if (!terminal || !terminal.is_active) {
      return { status: "error", message: "terminal-not-found" } satisfies MutationError;
    }
    if (parsed.data.serviceMode === "dine_in" && !parsed.data.tableId) {
      return { status: "error", message: "table-required" } satisfies MutationError;
    }

    const admin = createSupabaseAdminClient();
    const sessionValidation = await validateOpenTerminalSession({
      admin,
      tenantId: params.tenantId,
      terminalId: terminal.id,
      registerSessionId: parsed.data.registerSessionId,
      requireSession: terminal.require_open_session,
    });
    if (!sessionValidation.valid) {
      return { status: "error", message: sessionValidation.message } satisfies MutationError;
    }

    if (parsed.data.tableId) {
      const { data: table, error: tableError } = await admin
        .from("restaurant_tables")
        .select("id, hall:restaurant_halls!inner(branch_id)")
        .eq("tenant_id", params.tenantId)
        .eq("id", parsed.data.tableId)
        .maybeSingle();
      const hall = Array.isArray(table?.hall) ? table?.hall[0] : table?.hall;
      const tableBranchId = hall?.branch_id ?? null;
      if (
        tableError ||
        !table ||
        (tableBranchId && tableBranchId !== terminal.branch_id)
      ) {
        return { status: "error", message: "table-not-found" } satisfies MutationError;
      }
    }

    const cartPayload = {
      ...parsed.data.cartPayload,
      customerId: parsed.data.customerId ?? null,
      note: parsed.data.orderNote || null,
      serviceMode: parsed.data.serviceMode,
      tableId: parsed.data.tableId ?? null,
    };
    const orderPayload = {
      tenant_id: params.tenantId,
      branch_id: terminal.branch_id,
      terminal_id: terminal.id,
      register_session_id: parsed.data.registerSessionId ?? null,
      table_id: parsed.data.tableId ?? null,
      customer_id: parsed.data.customerId ?? null,
      service_mode: parsed.data.serviceMode,
      status: "open",
      order_note: parsed.data.orderNote || null,
      cart_payload: cartPayload,
      updated_at: new Date().toISOString(),
    };

    const { data: order, error } = parsed.data.restaurantOrderId
      ? await admin
          .from("restaurant_orders")
          .update(orderPayload)
          .eq("tenant_id", params.tenantId)
          .eq("id", parsed.data.restaurantOrderId)
          .eq("status", "open")
          .select("id")
          .single()
      : await admin
          .from("restaurant_orders")
          .insert({
            ...orderPayload,
            opened_by: actor.user.id,
          })
          .select("id")
          .single();

    if (error || !order) {
      return { status: "error", message: "restaurant-order-save-failed" } satisfies MutationError;
    }

    const kitchenTicketId = await createKitchenTicketPlaceholder({
      admin,
      tenantId: params.tenantId,
      restaurantOrderId: order.id,
      tableId: parsed.data.tableId ?? null,
      actorId: actor.user.id,
      lines: parsed.data.cartPayload.lines,
    });

    await admin.from("activity_log").insert({
      tenant_id: params.tenantId,
      entity_type: "restaurant_order",
      entity_id: order.id,
      action_type: parsed.data.restaurantOrderId
        ? "restaurant_order_updated"
        : "restaurant_order_created",
      actor_id: actor.user.id,
      metadata: {
        terminal_id: terminal.id,
        register_session_id: parsed.data.registerSessionId ?? null,
        table_id: parsed.data.tableId ?? null,
        service_mode: parsed.data.serviceMode,
        kitchen_ticket_id: kitchenTicketId ?? null,
        line_count: parsed.data.cartPayload.lines.length,
      },
    });

    revalidatePath(buildLocalePath(params.locale, `/pos/terminal/${terminal.id}`));
    return {
      status: "success" as const,
      restaurantOrderId: order.id as string,
      kitchenTicketId: kitchenTicketId ?? null,
    };
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error
          ? error.message
          : "restaurant-order-save-failed",
    } satisfies MutationError;
  }
}

export async function holdPosSaleAction(params: {
  locale: Locale;
  tenantId: string;
  values: HoldPosSaleValues;
}) {
  try {
    const parsed = holdPosSaleSchema.safeParse(params.values);
    if (!parsed.success)
      return { status: "error", message: "validation" } satisfies MutationError;

    const actor = await assertPosPermission(params.tenantId, "sell_at_terminal");
    const terminal = await getPosTerminalById(
      params.tenantId,
      parsed.data.terminalId,
    );
    if (!terminal) {
      return { status: "error", message: "terminal-not-found" } satisfies MutationError;
    }
    const admin = createSupabaseAdminClient();
    const sessionValidation = await validateOpenTerminalSession({
      admin,
      tenantId: params.tenantId,
      terminalId: terminal.id,
      registerSessionId: parsed.data.registerSessionId,
      requireSession: terminal.require_open_session,
    });
    if (!sessionValidation.valid) {
      return { status: "error", message: sessionValidation.message } satisfies MutationError;
    }

    const { data, error } = await admin
      .from("pos_held_sales")
      .insert({
        tenant_id: params.tenantId,
        branch_id: terminal.branch_id,
        terminal_id: terminal.id,
        register_session_id: parsed.data.registerSessionId ?? null,
        held_by: actor.user.id,
        customer_id: parsed.data.customerId ?? null,
        note: parsed.data.note || null,
        cart_payload: {
          ...parsed.data.cartPayload,
          customerId: parsed.data.customerId ?? null,
          note: parsed.data.note || null,
        },
        status: "held",
      })
      .select("id")
      .single();

    if (error || !data) {
      return { status: "error", message: "hold-sale-failed" } satisfies MutationError;
    }

    await admin.from("activity_log").insert({
      tenant_id: params.tenantId,
      entity_type: "pos_held_sale",
      entity_id: data.id,
      action_type: "pos_sale_held",
      actor_id: actor.user.id,
      metadata: {
        terminal_id: terminal.id,
        register_session_id: parsed.data.registerSessionId ?? null,
        line_count: parsed.data.cartPayload.lines.length,
      },
    });

    revalidatePath(buildLocalePath(params.locale, `/pos/terminal/${terminal.id}`));
    return { status: "success" as const, heldSaleId: data.id };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "hold-sale-failed",
    } satisfies MutationError;
  }
}

export async function resumeHeldPosSaleAction(params: {
  locale: Locale;
  tenantId: string;
  values: HeldSaleIdValues;
}) {
  try {
    const parsed = heldSaleIdSchema.safeParse(params.values);
    if (!parsed.success)
      return { status: "error", message: "validation" } satisfies MutationError;

    const actor = await assertPosPermission(params.tenantId, "sell_at_terminal");
    const admin = createSupabaseAdminClient();
    const { data: heldSale, error: fetchError } = await admin
      .from("pos_held_sales")
      .select("id, terminal_id, cart_payload, status")
      .eq("tenant_id", params.tenantId)
      .eq("id", parsed.data.heldSaleId)
      .maybeSingle();

    if (fetchError || !heldSale || heldSale.status !== "held") {
      return { status: "error", message: "held-sale-not-found" } satisfies MutationError;
    }

    const { data: claimed, error } = await admin
      .from("pos_held_sales")
      .update({ status: "resumed", resumed_at: new Date().toISOString() })
      .eq("id", heldSale.id)
      .eq("status", "held")
      .select("id");

    if (error) {
      return { status: "error", message: "resume-held-sale-failed" } satisfies MutationError;
    }
    // Another terminal resumed it first: resuming again would ring the same sale up twice.
    if (!claimed?.length) {
      return { status: "error", message: "held-sale-not-found" } satisfies MutationError;
    }

    await admin.from("activity_log").insert({
      tenant_id: params.tenantId,
      entity_type: "pos_held_sale",
      entity_id: heldSale.id,
      action_type: "pos_held_sale_resumed",
      actor_id: actor.user.id,
      metadata: {},
    });

    revalidatePath(buildLocalePath(params.locale, `/pos/terminal/${heldSale.terminal_id}`));
    return { status: "success" as const, cartPayload: heldSale.cart_payload };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "resume-held-sale-failed",
    } satisfies MutationError;
  }
}

export async function listHeldPosSalesAction(params: {
  tenantId: string;
  values: ListHeldPosSalesValues;
}) {
  try {
    const parsed = listHeldPosSalesSchema.safeParse(params.values);
    if (!parsed.success)
      return { status: "error", message: "validation" } satisfies MutationError;

    await assertPosPermission(params.tenantId, "sell_at_terminal");
    const admin = createSupabaseAdminClient();
    let query = admin
      .from("pos_held_sales")
      .select(
        "id, tenant_id, branch_id, terminal_id, register_session_id, held_by, customer_id, note, cart_payload, status, held_at, resumed_at, canceled_at",
      )
      .eq("tenant_id", params.tenantId)
      .eq("status", "held")
      .order("held_at", { ascending: false });

    if (parsed.data.terminalId) {
      query = query.eq("terminal_id", parsed.data.terminalId);
    }
    if (parsed.data.registerSessionId) {
      query = query.eq("register_session_id", parsed.data.registerSessionId);
    }

    const { data, error } = await query;
    if (error) {
      return { status: "error", message: "list-held-sales-failed" } satisfies MutationError;
    }

    return { status: "success" as const, heldSales: data ?? [] };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "list-held-sales-failed",
    } satisfies MutationError;
  }
}

export async function cancelHeldPosSaleAction(params: {
  locale: Locale;
  tenantId: string;
  values: HeldSaleIdValues;
}) {
  try {
    const parsed = heldSaleIdSchema.safeParse(params.values);
    if (!parsed.success)
      return { status: "error", message: "validation" } satisfies MutationError;

    const actor = await requireActor(params.tenantId);
    const admin = createSupabaseAdminClient();
    const { data: heldSale, error: fetchError } = await admin
      .from("pos_held_sales")
      .select("id, terminal_id, status, held_by")
      .eq("tenant_id", params.tenantId)
      .eq("id", parsed.data.heldSaleId)
      .maybeSingle();

    if (fetchError || !heldSale || heldSale.status !== "held") {
      return { status: "error", message: "held-sale-not-found" } satisfies MutationError;
    }

    if (
      heldSale.held_by !== actor.user.id &&
      requiresManagerOverrideForSensitivePosAction({
        role: actor.role,
        action: "cancel_held_sale",
      })
    ) {
      await createSupabaseAdminClient().from("activity_log").insert({
        tenant_id: params.tenantId,
        entity_type: "pos_held_sale",
        entity_id: parsed.data.heldSaleId,
        action_type: "manager_approval_required",
        actor_id: actor.user.id,
        metadata: { action: "cancel_held_sale" },
      });
      return {
        status: "error",
        message: "manager-approval-required",
      } satisfies MutationError;
    }

    const { error } = await admin
      .from("pos_held_sales")
      .update({ status: "canceled", canceled_at: new Date().toISOString() })
      .eq("id", heldSale.id);

    if (error) {
      return { status: "error", message: "cancel-held-sale-failed" } satisfies MutationError;
    }

    await admin.from("activity_log").insert({
      tenant_id: params.tenantId,
      entity_type: "pos_held_sale",
      entity_id: heldSale.id,
      action_type: "pos_held_sale_canceled",
      actor_id: actor.user.id,
      metadata: { reason: parsed.data.reason || null },
    });

    revalidatePath(buildLocalePath(params.locale, `/pos/terminal/${heldSale.terminal_id}`));
    return { status: "success" as const };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "cancel-held-sale-failed",
    } satisfies MutationError;
  }
}

export async function lookupPosReturnSaleAction(params: {
  tenantId: string;
  values: LookupPosReturnValues;
}) {
  try {
    const parsed = lookupPosReturnSchema.safeParse(params.values);
    if (!parsed.success)
      return { status: "error", message: "validation" } satisfies MutationError;

    await assertPosPermission(params.tenantId, "sell_at_terminal");
    const admin = createSupabaseAdminClient();
    const invoiceQuery = admin
      .from("invoices")
      .select("id, document_number, branch_id, total_amount, issued_at")
      .eq("tenant_id", params.tenantId)
      .eq("sales_channel", "pos");

    const uuidLike =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        parsed.data.query,
      );
    const { data: invoice, error: invoiceError } = uuidLike
      ? await invoiceQuery.eq("id", parsed.data.query).maybeSingle()
      : await invoiceQuery.eq("document_number", parsed.data.query).maybeSingle();

    if (invoiceError || !invoice) {
      return { status: "error", message: "sale-not-found" } satisfies MutationError;
    }

    const { data: lines, error: lineError } = await admin
      .from("invoice_lines")
      .select(
        "id, item_id, description, quantity, unit_price, line_total, unit_snapshot, item:catalog_items(track_inventory)",
      )
      .eq("tenant_id", params.tenantId)
      .eq("invoice_id", invoice.id);
    if (lineError) {
      return { status: "error", message: "return-lookup-failed" } satisfies MutationError;
    }

    const lineIds = (lines ?? []).map((line) => line.id);
    const { data: returnedLines } = lineIds.length
      ? await admin
          .from("return_lines")
          .select("source_sales_document_line_id, quantity_returned")
          .in("source_sales_document_line_id", lineIds)
      : { data: [] };
    const returnedByLine = new Map<string, number>();
    for (const line of returnedLines ?? []) {
      if (!line.source_sales_document_line_id) continue;
      returnedByLine.set(
        line.source_sales_document_line_id,
        (returnedByLine.get(line.source_sales_document_line_id) ?? 0) +
          Number(line.quantity_returned ?? 0),
      );
    }

    return {
      status: "success" as const,
      sale: invoice,
      lines: (lines ?? []).map((line) => {
        const quantityReturned = returnedByLine.get(line.id) ?? 0;
        const item = Array.isArray(line.item) ? line.item[0] : line.item;
        return {
          sourceLineId: line.id,
          itemId: line.item_id,
          description: line.description,
          quantitySold: Number(line.quantity),
          quantityReturned,
          maxReturnable: calculateMaxReturnable({
            quantitySold: Number(line.quantity),
            quantityAlreadyReturned: quantityReturned,
          }),
          unitPrice: Number(line.unit_price),
          lineTotal: Number(line.line_total),
          trackInventory: Boolean(item?.track_inventory),
          unitSnapshot: line.unit_snapshot,
        };
      }),
    };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "return-lookup-failed",
    } satisfies MutationError;
  }
}

function buildReturnReceiptPayload(params: {
  returnId: string;
  originalReceiptNumber: string | null;
  createdAt: string;
  cashierUserId: string;
  refundMethod: string;
  refundAmount: number;
  reason?: string | null;
  lines: Array<{
    description: string;
    quantity: number;
    lineTotal: number;
    restockCondition: string;
  }>;
}): PosReturnReceiptPayload {
  return {
    returnId: params.returnId,
    returnNumber: `RET-${params.returnId.slice(0, 8)}`,
    originalReceiptNumber: params.originalReceiptNumber,
    createdAt: params.createdAt,
    cashierUserId: params.cashierUserId,
    refundMethod: params.refundMethod,
    refundAmount: params.refundAmount,
    reason: params.reason ?? null,
    lines: params.lines,
  };
}

export async function completePosReturnAction(params: {
  locale: Locale;
  tenantId: string;
  values: CompletePosReturnValues;
}) {
  try {
    const parsed = completePosReturnSchema.safeParse(params.values);
    if (!parsed.success)
      return { status: "error", message: "validation" } satisfies MutationError;

    const actor = await requireActor(params.tenantId);
    if (parsed.data.refundMethod === "cash") {
      const permission = await requireManagerPermission({
        tenantId: params.tenantId,
        action: "cash_refund",
        entityType: "invoice",
        entityId: parsed.data.sourceSalesDocumentId,
      });
      if (permission.status === "error") {
        return permission satisfies MutationError;
      }
    }

    const admin = createSupabaseAdminClient();
    const terminal = await getPosTerminalById(
      params.tenantId,
      parsed.data.terminalId,
    );
    if (!terminal) {
      return { status: "error", message: "terminal-not-found" } satisfies MutationError;
    }
    const sessionValidation = await validateOpenTerminalSession({
      admin,
      tenantId: params.tenantId,
      terminalId: terminal.id,
      registerSessionId: parsed.data.registerSessionId ?? null,
      requireSession:
        terminal.require_open_session || parsed.data.refundMethod === "cash",
    });
    if (!sessionValidation.valid) {
      return { status: "error", message: sessionValidation.message } satisfies MutationError;
    }

    const lookup = await lookupPosReturnSaleAction({
      tenantId: params.tenantId,
      values: { query: parsed.data.sourceSalesDocumentId },
    });
    if (lookup.status !== "success") return lookup;

    const returnableByLine = new Map(
      lookup.lines.map((line) => [line.sourceLineId, line]),
    );
    // Validate the total per sale line, so the same line listed twice cannot exceed what was sold.
    const requestedBySourceLine = new Map<string, number>();
    for (const line of parsed.data.lines) {
      requestedBySourceLine.set(
        line.sourceSalesDocumentLineId,
        (requestedBySourceLine.get(line.sourceSalesDocumentLineId) ?? 0) + line.quantity,
      );
    }
    for (const [sourceLineId, requestedQuantity] of requestedBySourceLine) {
      const validation = validateReturnQuantity({
        requestedQuantity,
        maxReturnable: returnableByLine.get(sourceLineId)?.maxReturnable ?? 0,
      });
      if (!validation.valid) {
        return { status: "error", message: validation.reason } satisfies MutationError;
      }
    }
    // Item and refund price come from the original sale line (after discounts and tax), never from the client.
    const lines = parsed.data.lines.map((line) => {
      const sourceLine = returnableByLine.get(line.sourceSalesDocumentLineId)!;
      return {
        ...line,
        itemId: sourceLine.itemId,
        unitPrice:
          sourceLine.quantitySold > 0
            ? Math.round((sourceLine.lineTotal / sourceLine.quantitySold) * 100) / 100
            : 0,
      };
    });

    const refundAmount =
      parsed.data.refundMethod === "no_refund" ||
      parsed.data.refundMethod === "exchange"
        ? 0
        : lines.reduce(
            (sum, line) => sum + line.quantity * line.unitPrice,
            0,
          );

    const { data: returnRow, error: returnError } = await admin
      .from("returns")
      .insert({
        tenant_id: params.tenantId,
        source_sales_document_id: parsed.data.sourceSalesDocumentId,
        source_channel: "pos",
        branch_id: terminal.branch_id,
        return_method:
          parsed.data.refundMethod === "exchange"
            ? "exchange"
            : parsed.data.refundMethod === "store_credit"
              ? "store_credit"
              : "restock_and_refund",
        status: "completed",
        reason_code: parsed.data.reason || null,
        created_by: actor.user.id,
        notes: parsed.data.reason || null,
      })
      .select("id, created_at")
      .single();
    if (returnError || !returnRow) {
      return { status: "error", message: "return-failed" } satisfies MutationError;
    }

    const { error: returnLinesError } = await admin.from("return_lines").insert(
      lines.map((line) => ({
        tenant_id: params.tenantId,
        return_id: returnRow.id,
        source_sales_document_line_id: line.sourceSalesDocumentLineId,
        item_id: line.itemId,
        quantity_returned: line.quantity,
        quantity_restocked: shouldRestockSellable(line.restockCondition)
          ? line.quantity
          : 0,
        refund_amount:
          parsed.data.refundMethod === "no_refund" ||
          parsed.data.refundMethod === "exchange"
            ? 0
            : line.quantity * line.unitPrice,
        restock_condition: line.restockCondition,
        reason_code: parsed.data.reason || null,
      })),
    );
    if (returnLinesError) {
      // The return has no lines yet, so removing it leaves nothing half-recorded.
      await admin.from("returns").delete().eq("tenant_id", params.tenantId).eq("id", returnRow.id);
      logActionError({ action: "completePosReturn", tenantId: params.tenantId, error: returnLinesError.message });
      return { status: "error", message: "return-failed" } satisfies MutationError;
    }

    const itemIds = lines.map((line) => line.itemId);
    const { data: items } = await admin
      .from("catalog_items")
      .select("id, track_inventory, unit_of_measure")
      .eq("tenant_id", params.tenantId)
      .in("id", itemIds);
    const itemById = new Map((items ?? []).map((item) => [item.id, item]));
    const inventoryRows = lines
      .filter((line) => {
        const item = itemById.get(line.itemId);
        return item?.track_inventory && shouldRestockSellable(line.restockCondition);
      })
      .map((line) => ({
        tenant_id: params.tenantId,
        branch_id: terminal.branch_id,
        item_id: line.itemId,
        movement_type: "return_in",
        channel: "pos",
        quantity_delta: line.quantity,
        unit_snapshot: itemById.get(line.itemId)?.unit_of_measure ?? "pc",
        source_document_type: "return",
        source_document_id: returnRow.id,
        metadata: {
          source_sales_document_id: parsed.data.sourceSalesDocumentId,
          restock_condition: line.restockCondition,
        },
        created_by: actor.user.id,
      }));
    if (inventoryRows.length) {
      const { error: movementError } = await admin.from("inventory_movements").insert(inventoryRows);
      if (movementError) {
        logActionError({ action: "completePosReturn:restock", tenantId: params.tenantId, error: movementError.message });
      }
    }

    const { data: refundRow, error: refundError } = await admin
      .from("refunds")
      .insert({
        tenant_id: params.tenantId,
        return_id: returnRow.id,
        source_sales_document_id: parsed.data.sourceSalesDocumentId,
        branch_id: terminal.branch_id,
        terminal_id: terminal.id,
        register_session_id: parsed.data.registerSessionId ?? null,
        refund_method: parsed.data.refundMethod,
        amount: refundAmount,
        reason: parsed.data.reason || null,
        processed_by: actor.user.id,
        payload: {
          line_count: lines.length,
        },
      })
      .select("id")
      .single();
    if (refundError || !refundRow) {
      return { status: "error", message: "refund-failed" } satisfies MutationError;
    }

    if (parsed.data.refundMethod === "cash" && refundAmount > 0) {
      const { error: cashError } = await admin.from("pos_cash_movements").insert({
        tenant_id: params.tenantId,
        branch_id: terminal.branch_id,
        terminal_id: terminal.id,
        register_session_id: parsed.data.registerSessionId ?? null,
        movement_type: "cash_refund",
        amount: refundAmount,
        currency_code: "CHF",
        performed_by: actor.user.id,
        reason: parsed.data.reason || "POS return refund",
        source_document_id: parsed.data.sourceSalesDocumentId,
      });
      if (cashError) {
        logActionError({ action: "completePosReturn:cash", tenantId: params.tenantId, error: cashError.message });
      }
    }

    await admin.from("activity_log").insert({
      tenant_id: params.tenantId,
      entity_type: "return",
      entity_id: returnRow.id,
      action_type: "pos_return_completed",
      actor_id: actor.user.id,
      metadata: {
        refund_id: refundRow.id,
        refund_method: parsed.data.refundMethod,
        refund_amount: refundAmount,
        source_sales_document_id: parsed.data.sourceSalesDocumentId,
      },
    });

    const sourceSale = lookup.sale;
    const receipt = buildReturnReceiptPayload({
      returnId: returnRow.id,
      originalReceiptNumber: sourceSale.document_number,
      createdAt: returnRow.created_at,
      cashierUserId: actor.user.id,
      refundMethod: parsed.data.refundMethod,
      refundAmount,
      reason: parsed.data.reason || null,
      lines: lines.map((line) => {
        const sourceLine = returnableByLine.get(line.sourceSalesDocumentLineId);
        return {
          description: sourceLine?.description ?? line.itemId,
          quantity: line.quantity,
          lineTotal:
            parsed.data.refundMethod === "no_refund" ||
            parsed.data.refundMethod === "exchange"
              ? 0
              : line.quantity * line.unitPrice,
          restockCondition: line.restockCondition,
        };
      }),
    });

    revalidatePath(buildLocalePath(params.locale, `/pos/terminal/${terminal.id}`));
    return { status: "success" as const, returnId: returnRow.id, receipt };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "return-failed",
    } satisfies MutationError;
  }
}

export async function holdPosSale(
  params: Parameters<typeof holdPosSaleAction>[0],
) {
  return holdPosSaleAction(params);
}

export async function resumeHeldPosSale(
  params: Parameters<typeof resumeHeldPosSaleAction>[0],
) {
  return resumeHeldPosSaleAction(params);
}

export async function cancelHeldPosSale(
  params: Parameters<typeof cancelHeldPosSaleAction>[0],
) {
  return cancelHeldPosSaleAction(params);
}

export async function listHeldPosSales(
  params: Parameters<typeof listHeldPosSalesAction>[0],
) {
  return listHeldPosSalesAction(params);
}

export async function lookupPosReceipt(
  params: Parameters<typeof lookupPosReturnSaleAction>[0],
) {
  return lookupPosReturnSaleAction(params);
}

export async function createPosReturn(
  params: Parameters<typeof completePosReturnAction>[0],
) {
  return completePosReturnAction(params);
}

export async function createRefund(
  params: Parameters<typeof completePosReturnAction>[0],
) {
  return completePosReturnAction(params);
}

export async function savePosDashboardLayoutAction(params: {
  locale: Locale;
  tenantId: string;
  values: SavePosDashboardLayoutValues;
}) {
  try {
    const parsed = savePosDashboardLayoutSchema.safeParse(params.values);
    if (!parsed.success)
      return { status: "error", message: "validation" } satisfies MutationError;

    const actor = await assertPosPermission(
      params.tenantId,
      "manage_pos_layout",
    );
    const admin = createSupabaseAdminClient();
    const [items, categories, productGroups] = await Promise.all([
      admin.from("catalog_items").select("id").eq("tenant_id", params.tenantId),
      admin
        .from("catalog_categories")
        .select("id")
        .eq("tenant_id", params.tenantId),
      admin
        .from("product_groups")
        .select("id")
        .eq("tenant_id", params.tenantId),
    ]);

    if (items.error || categories.error || productGroups.error) {
      return {
        status: "error",
        message: "layout-reference-check-failed",
      } satisfies MutationError;
    }

    const referenceValidation = validatePosLayoutReferences(
      parsed.data.layoutSchema,
      {
        itemIds: new Set((items.data ?? []).map((item) => item.id)),
        categoryIds: new Set(
          (categories.data ?? []).map((category) => category.id),
        ),
        productGroupIds: new Set(
          (productGroups.data ?? []).map((group) => group.id),
        ),
      },
    );

    if (!referenceValidation.valid) {
      return {
        status: "error",
        message: referenceValidation.reason,
      } satisfies MutationError;
    }

    if (parsed.data.isDefault) {
      let clearDefaults = admin
        .from("pos_dashboard_layouts")
        .update({ is_default: false })
        .eq("tenant_id", params.tenantId);
      if (parsed.data.terminalId) {
        clearDefaults = clearDefaults.eq("terminal_id", parsed.data.terminalId);
      } else if (parsed.data.branchId) {
        clearDefaults = clearDefaults
          .is("terminal_id", null)
          .eq("branch_id", parsed.data.branchId);
      } else {
        clearDefaults = clearDefaults
          .is("terminal_id", null)
          .is("branch_id", null);
      }

      const { error: clearError } = await clearDefaults;
      if (clearError)
        return {
          status: "error",
          message: "save-layout-failed",
        } satisfies MutationError;
    }

    const scopeType = parsed.data.terminalId
      ? "terminal"
      : parsed.data.branchId
        ? "branch"
        : "tenant";
    const now = new Date().toISOString();
    const status = parsed.data.publish ? "published" : "draft";
    const layoutSchema = {
      ...parsed.data.layoutSchema,
      publishedVersion: parsed.data.publish
        ? 1
        : parsed.data.layoutSchema.publishedVersion,
    };

    const { data: layoutRow, error } = await admin
      .from("pos_dashboard_layouts")
      .insert({
        tenant_id: params.tenantId,
        branch_id: parsed.data.branchId ?? null,
        terminal_id: parsed.data.terminalId ?? null,
        name: parsed.data.name,
        is_default: parsed.data.isDefault,
        layout_schema: layoutSchema,
        status,
        version: 1,
        published_version: parsed.data.publish ? 1 : null,
        scope_type: scopeType,
        published_at: parsed.data.publish ? now : null,
        published_by: parsed.data.publish ? actor.user.id : null,
        is_active: true,
        created_by: actor.user.id,
      })
      .select("id")
      .single();

    if (error || !layoutRow)
      return {
        status: "error",
        message: "save-layout-failed",
      } satisfies MutationError;

    if (parsed.data.publish) {
      const { error: versionError } = await admin
        .from("pos_dashboard_layout_versions")
        .insert({
          tenant_id: params.tenantId,
          layout_id: layoutRow.id,
          version: 1,
          layout_schema: layoutSchema,
          created_by: actor.user.id,
        });

      if (versionError)
        return {
          status: "error",
          message: "save-layout-version-failed",
        } satisfies MutationError;
    }

    revalidatePath(buildLocalePath(params.locale, appRoutePaths.posLayouts));
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "save-layout-failed",
    } satisfies MutationError;
  }
}

/**
 * Prices the cart exactly as completePosSaleAction will (customer and group prices, discount rules), so the till
 * shows and charges the same total. The till's own estimate only knows list prices, so card payments for
 * customers with special pricing were rejected with "exact-payment-required".
 */
export async function previewPosCartAction(params: { tenantId: string; values: unknown }) {
  const parsed = previewPosCartSchema.safeParse(params.values);
  if (!parsed.success) return { status: "error" as const, message: "validation" };
  try {
    await requireActor(params.tenantId);
    const pricing = await getPosPricingLookups({
      tenantId: params.tenantId,
      customerId: parsed.data.customerId ?? null,
      itemIds: parsed.data.lines.map((line) => line.itemId),
    });
    const { calculatedLines, summary } = calculatePosTotals(
      buildPosResolvedLines({
        lines: parsed.data.lines,
        items: pricing.items,
        taxes: pricing.taxes,
        customer: pricing.customer,
        customerItemPrices: pricing.customerItemPrices,
        customerGroupItemPrices: pricing.customerGroupItemPrices,
        discountRules: pricing.discountRules,
        locale: parsed.data.locale,
      }),
    );
    return {
      status: "success" as const,
      totals: { subtotal: summary.subtotal, discount: summary.discount, tax: summary.tax, total: summary.total },
      lines: calculatedLines.map((line) => ({ unitPrice: line.unitPrice, lineTotal: line.lineTotal })),
    };
  } catch (error) {
    return { status: "error" as const, message: error instanceof Error ? error.message : "preview-failed" };
  }
}
