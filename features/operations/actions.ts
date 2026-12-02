"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  createCouponCodeSchema,
  createNotificationTemplateSchema,
  createPromotionSchema,
  createReservationSchema,
  createReturnSchema,
  createTransferSchema,
  completeReturnSchema,
  receiveTransferSchema,
  sendTransferSchema,
} from "@/features/operations/schemas";
import {
  buildNotificationDeliveries,
  deriveReservationStatus,
  deriveReturnInventoryEffect,
  deriveTransferStatus,
  validateTransferReceipt,
} from "@/features/operations/server/engine";
import { listNotificationTemplates } from "@/features/operations/server/repository";
import { managerRoles, memberRoles, requireTenantRole } from "@/features/_shared/server/tenant-access";
import { buildLocalePath } from "@/lib/auth/paths";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Locale } from "@/lib/i18n";
import { todayIn } from "@/lib/dates";

async function logActivity(params: {
  tenantId: string;
  entityType: string;
  entityId: string;
  actionType: string;
  metadata?: Record<string, unknown>;
}) {
  const admin = createSupabaseAdminClient();
  await admin.from("activity_log").insert({
    tenant_id: params.tenantId,
    entity_type: params.entityType,
    entity_id: params.entityId,
    action_type: params.actionType,
    actor_id: null,
    metadata: params.metadata ?? {},
  });
}

export async function createReservationAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const parsed = createReservationSchema.safeParse({
    tenantId: formData.get("tenantId"),
    itemId: formData.get("itemId"),
    branchId: formData.get("branchId"),
    locationId: formData.get("locationId") || null,
    sourceDocumentId: formData.get("sourceDocumentId") || null,
    sourceDocumentLineId: formData.get("sourceDocumentLineId") || null,
    sourceType: formData.get("sourceType"),
    reservedQuantity: formData.get("reservedQuantity"),
    expiresAt: formData.get("expiresAt"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    redirect(buildLocalePath(locale, "/operations/reservations"));
  }

  await requireTenantRole(parsed.data.tenantId, memberRoles);
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("inventory_reservations")
    .insert({
      tenant_id: parsed.data.tenantId,
      item_id: parsed.data.itemId,
      branch_id: parsed.data.branchId,
      location_id: parsed.data.locationId || null,
      source_document_id: parsed.data.sourceDocumentId || null,
      source_document_line_id: parsed.data.sourceDocumentLineId || null,
      source_type: parsed.data.sourceType,
      reserved_quantity: parsed.data.reservedQuantity,
      status: deriveReservationStatus({
        reservedQuantity: parsed.data.reservedQuantity,
        fulfilledQuantity: 0,
        releasedQuantity: 0,
        expiresAt: parsed.data.expiresAt || null,
      }),
      expires_at: parsed.data.expiresAt || null,
      notes: parsed.data.notes || null,
    })
    .select("id")
    .single();

  if (data?.id) {
    await logActivity({
      tenantId: parsed.data.tenantId,
      entityType: "inventory_reservation",
      entityId: data.id,
      actionType: "reservation_created",
      metadata: {
        source_type: parsed.data.sourceType,
        reserved_quantity: parsed.data.reservedQuantity,
      },
    });
  }

  revalidatePath(buildLocalePath(locale, "/operations/reservations"));
  redirect(buildLocalePath(locale, "/operations/reservations"));
}

export async function releaseReservationAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const reservationId = formData.get("reservationId")?.toString() || "";
  const tenantId = formData.get("tenantId")?.toString() || "";
  const releaseQuantity = Number(formData.get("releaseQuantity") || 0);

  if (!reservationId || !tenantId || releaseQuantity <= 0) {
    redirect(buildLocalePath(locale, "/operations/reservations"));
  }

  await requireTenantRole(tenantId, memberRoles);
  const admin = createSupabaseAdminClient();
  const { data: reservation } = await admin
    .from("inventory_reservations")
    .select("id, reserved_quantity, fulfilled_quantity, released_quantity, expires_at")
    .eq("id", reservationId)
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (!reservation) {
    redirect(buildLocalePath(locale, "/operations/reservations"));
  }

  const nextReleased = Number(reservation.released_quantity) + releaseQuantity;
  await admin
    .from("inventory_reservations")
    .update({
      released_quantity: nextReleased,
      status: deriveReservationStatus({
        reservedQuantity: Number(reservation.reserved_quantity),
        fulfilledQuantity: Number(reservation.fulfilled_quantity),
        releasedQuantity: nextReleased,
        expiresAt: reservation.expires_at,
      }),
    })
    .eq("id", reservationId);

  await logActivity({
    tenantId,
    entityType: "inventory_reservation",
    entityId: reservationId,
    actionType: "reservation_released",
    metadata: {
      released_quantity: releaseQuantity,
    },
  });

  revalidatePath(buildLocalePath(locale, "/operations/reservations"));
  redirect(buildLocalePath(locale, "/operations/reservations"));
}

export async function createTransferAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const parsed = createTransferSchema.safeParse({
    tenantId: formData.get("tenantId"),
    fromBranchId: formData.get("fromBranchId"),
    fromLocationId: formData.get("fromLocationId") || null,
    toBranchId: formData.get("toBranchId"),
    toLocationId: formData.get("toLocationId") || null,
    itemId: formData.get("itemId"),
    quantityRequested: formData.get("quantityRequested"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    redirect(buildLocalePath(locale, "/operations/transfers"));
  }

  await requireTenantRole(parsed.data.tenantId, memberRoles);
  const admin = createSupabaseAdminClient();
  const { data: transfer } = await admin
    .from("inventory_transfers")
    .insert({
      tenant_id: parsed.data.tenantId,
      from_branch_id: parsed.data.fromBranchId,
      from_location_id: parsed.data.fromLocationId || null,
      to_branch_id: parsed.data.toBranchId,
      to_location_id: parsed.data.toLocationId || null,
      status: "requested",
      requested_by: null,
      notes: parsed.data.notes || null,
    })
    .select("id")
    .single();

  if (transfer?.id) {
    await admin.from("inventory_transfer_lines").insert({
      tenant_id: parsed.data.tenantId,
      transfer_id: transfer.id,
      item_id: parsed.data.itemId,
      quantity_requested: parsed.data.quantityRequested,
    });

    await logActivity({
      tenantId: parsed.data.tenantId,
      entityType: "inventory_transfer",
      entityId: transfer.id,
      actionType: "transfer_created",
      metadata: {
        quantity_requested: parsed.data.quantityRequested,
      },
    });
  }

  revalidatePath(buildLocalePath(locale, "/operations/transfers"));
  redirect(buildLocalePath(locale, "/operations/transfers"));
}

export async function sendTransferAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const parsed = sendTransferSchema.safeParse({
    transferId: formData.get("transferId"),
    quantitySent: formData.get("quantitySent"),
  });
  const tenantId = formData.get("tenantId")?.toString() || "";

  if (!parsed.success || !tenantId) {
    redirect(buildLocalePath(locale, "/operations/transfers"));
  }

  await requireTenantRole(tenantId, memberRoles);
  const admin = createSupabaseAdminClient();
  const { data: transfer } = await admin
    .from("inventory_transfers")
    .select("id, tenant_id, from_branch_id, from_location_id")
    .eq("id", parsed.data.transferId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const { data: line } = await admin
    .from("inventory_transfer_lines")
    .select("id, item_id, quantity_requested, quantity_sent, quantity_received, item:catalog_items(unit_of_measure)")
    .eq("transfer_id", parsed.data.transferId)
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (!transfer || !line) {
    redirect(buildLocalePath(locale, "/operations/transfers"));
  }

  const nextSent = Number(line.quantity_sent) + parsed.data.quantitySent;
  await admin
    .from("inventory_transfer_lines")
    .update({
      quantity_sent: nextSent,
    })
    .eq("id", line.id);

  await admin
    .from("inventory_transfers")
    .update({
      status: deriveTransferStatus({
        quantityRequested: Number(line.quantity_requested),
        quantitySent: nextSent,
        quantityReceived: Number(line.quantity_received),
      }),
      shipped_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.transferId);

  const item = Array.isArray(line.item) ? line.item[0] : line.item;
  await admin.from("inventory_movements").insert({
    tenant_id: tenantId,
    branch_id: transfer.from_branch_id,
    location_id: transfer.from_location_id,
    item_id: line.item_id,
    movement_type: "transfer_out",
    channel: "transfer",
    quantity_delta: -Math.abs(parsed.data.quantitySent),
    unit_snapshot: item?.unit_of_measure ?? "pc",
    source_document_type: "inventory_transfer",
    source_document_id: parsed.data.transferId,
    metadata: {
      transfer_id: parsed.data.transferId,
    },
    created_by: null,
  });

  await logActivity({
    tenantId,
    entityType: "inventory_transfer",
    entityId: parsed.data.transferId,
    actionType: "transfer_sent",
    metadata: {
      quantity_sent: parsed.data.quantitySent,
    },
  });

  revalidatePath(buildLocalePath(locale, "/operations/transfers"));
  redirect(buildLocalePath(locale, `/operations/transfers/${parsed.data.transferId}`));
}

export async function receiveTransferAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const parsed = receiveTransferSchema.safeParse({
    transferId: formData.get("transferId"),
    quantityReceived: formData.get("quantityReceived"),
  });
  const tenantId = formData.get("tenantId")?.toString() || "";

  if (!parsed.success || !tenantId) {
    redirect(buildLocalePath(locale, "/operations/transfers"));
  }

  await requireTenantRole(tenantId, memberRoles);
  const admin = createSupabaseAdminClient();
  const { data: transfer } = await admin
    .from("inventory_transfers")
    .select("id, tenant_id, to_branch_id, to_location_id")
    .eq("id", parsed.data.transferId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const { data: line } = await admin
    .from("inventory_transfer_lines")
    .select("id, item_id, quantity_requested, quantity_sent, quantity_received, item:catalog_items(unit_of_measure)")
    .eq("transfer_id", parsed.data.transferId)
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (!transfer || !line) {
    redirect(buildLocalePath(locale, "/operations/transfers"));
  }

  const receiptValidation = validateTransferReceipt({
    quantitySent: Number(line.quantity_sent),
    quantityReceived: Number(line.quantity_received),
    incomingQuantity: parsed.data.quantityReceived,
  });

  if (!receiptValidation.valid) {
    redirect(buildLocalePath(locale, `/operations/transfers/${parsed.data.transferId}`));
  }

  await admin
    .from("inventory_transfer_lines")
    .update({
      quantity_received: receiptValidation.nextReceived,
    })
    .eq("id", line.id);

  await admin
    .from("inventory_transfers")
    .update({
      status: deriveTransferStatus({
        quantityRequested: Number(line.quantity_requested),
        quantitySent: Number(line.quantity_sent),
        quantityReceived: receiptValidation.nextReceived,
      }),
      received_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.transferId);

  const item = Array.isArray(line.item) ? line.item[0] : line.item;
  await admin.from("inventory_movements").insert({
    tenant_id: tenantId,
    branch_id: transfer.to_branch_id,
    location_id: transfer.to_location_id,
    item_id: line.item_id,
    movement_type: "transfer_in",
    channel: "transfer",
    quantity_delta: parsed.data.quantityReceived,
    unit_snapshot: item?.unit_of_measure ?? "pc",
    source_document_type: "inventory_transfer",
    source_document_id: parsed.data.transferId,
    metadata: {
      transfer_id: parsed.data.transferId,
    },
    created_by: null,
  });

  await logActivity({
    tenantId,
    entityType: "inventory_transfer",
    entityId: parsed.data.transferId,
    actionType: "transfer_received",
    metadata: {
      quantity_received: parsed.data.quantityReceived,
    },
  });

  revalidatePath(buildLocalePath(locale, "/operations/transfers"));
  redirect(buildLocalePath(locale, `/operations/transfers/${parsed.data.transferId}`));
}

export async function createReturnAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const parsed = createReturnSchema.safeParse({
    tenantId: formData.get("tenantId"),
    sourceSalesDocumentId: formData.get("sourceSalesDocumentId"),
    sourceChannel: formData.get("sourceChannel"),
    branchId: formData.get("branchId") || null,
    returnMethod: formData.get("returnMethod"),
    itemId: formData.get("itemId"),
    sourceSalesDocumentLineId: formData.get("sourceSalesDocumentLineId") || null,
    quantityReturned: formData.get("quantityReturned"),
    refundAmount: formData.get("refundAmount"),
    reasonCode: formData.get("reasonCode"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    redirect(buildLocalePath(locale, "/operations/returns"));
  }

  await requireTenantRole(parsed.data.tenantId, memberRoles);
  const admin = createSupabaseAdminClient();
  const { data: returnRow } = await admin
    .from("returns")
    .insert({
      tenant_id: parsed.data.tenantId,
      source_sales_document_id: parsed.data.sourceSalesDocumentId,
      source_channel: parsed.data.sourceChannel,
      branch_id: parsed.data.branchId || null,
      return_method: parsed.data.returnMethod,
      status: "requested",
      reason_code: parsed.data.reasonCode || null,
      created_by: null,
      notes: parsed.data.notes || null,
    })
    .select("id")
    .single();

  if (returnRow?.id) {
    await admin.from("return_lines").insert({
      tenant_id: parsed.data.tenantId,
      return_id: returnRow.id,
      source_sales_document_line_id: parsed.data.sourceSalesDocumentLineId || null,
      item_id: parsed.data.itemId,
      quantity_returned: parsed.data.quantityReturned,
      refund_amount: parsed.data.refundAmount,
      quantity_restocked: 0,
      restock_condition: "damaged",
      reason_code: parsed.data.reasonCode || null,
    });

    await logActivity({
      tenantId: parsed.data.tenantId,
      entityType: "return",
      entityId: returnRow.id,
      actionType: "return_created",
      metadata: {
        source_channel: parsed.data.sourceChannel,
      },
    });
  }

  revalidatePath(buildLocalePath(locale, "/operations/returns"));
  redirect(buildLocalePath(locale, "/operations/returns"));
}

export async function completeReturnAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const parsed = completeReturnSchema.safeParse({
    returnId: formData.get("returnId"),
    quantityRestocked: formData.get("quantityRestocked"),
    refundAmount: formData.get("refundAmount"),
    restockCondition: formData.get("restockCondition"),
  });
  const tenantId = formData.get("tenantId")?.toString() || "";

  if (!parsed.success || !tenantId) {
    redirect(buildLocalePath(locale, "/operations/returns"));
  }

  await requireTenantRole(tenantId, memberRoles);
  const admin = createSupabaseAdminClient();
  const { data: returnRow } = await admin
    .from("returns")
    .select("id, source_sales_document_id, branch_id")
    .eq("id", parsed.data.returnId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const { data: returnLine } = await admin
    .from("return_lines")
    .select("id, item_id, quantity_returned, refund_amount, item:catalog_items(unit_of_measure)")
    .eq("return_id", parsed.data.returnId)
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (!returnRow || !returnLine) {
    redirect(buildLocalePath(locale, "/operations/returns"));
  }

  await admin
    .from("return_lines")
    .update({
      quantity_restocked: parsed.data.quantityRestocked,
      refund_amount: parsed.data.refundAmount,
      restock_condition: parsed.data.restockCondition,
    })
    .eq("id", returnLine.id);

  await admin
    .from("returns")
    .update({
      status: "completed",
    })
    .eq("id", parsed.data.returnId);

  const stockEffect = deriveReturnInventoryEffect({
    quantityReturned: Number(returnLine.quantity_returned),
    quantityRestocked: parsed.data.quantityRestocked,
    restockCondition: parsed.data.restockCondition,
  });
  const item = Array.isArray(returnLine.item) ? returnLine.item[0] : returnLine.item;

  if (stockEffect.sellableRestock > 0 && returnRow.branch_id) {
    await admin.from("inventory_movements").insert({
      tenant_id: tenantId,
      branch_id: returnRow.branch_id,
      item_id: returnLine.item_id,
      movement_type: "return_restock",
      channel: "return",
      quantity_delta: stockEffect.sellableRestock,
      unit_snapshot: item?.unit_of_measure ?? "pc",
      source_document_type: "return",
      source_document_id: parsed.data.returnId,
      metadata: {
        return_id: parsed.data.returnId,
        restock_condition: parsed.data.restockCondition,
      },
      created_by: null,
    });
  }

  if (parsed.data.refundAmount > 0) {
    const { data: refundPayment } = await admin
      .from("invoice_payments")
      .insert({
        tenant_id: tenantId,
        invoice_id: returnRow.source_sales_document_id,
        payment_date: todayIn(),
        payment_method: "refund",
        amount: -Math.abs(parsed.data.refundAmount),
        reference: `return:${parsed.data.returnId}`,
        notes: "Return refund compensation",
        created_by: null,
      })
      .select("id")
      .single();

    if (refundPayment?.id) {
      await admin.from("payment_allocations").insert({
        tenant_id: tenantId,
        payment_id: refundPayment.id,
        invoice_id: returnRow.source_sales_document_id,
        allocated_amount: -Math.abs(parsed.data.refundAmount),
        currency_code: "CHF",
        created_by: null,
      });
    }
  }

  await logActivity({
    tenantId,
    entityType: "return",
    entityId: parsed.data.returnId,
    actionType: "return_completed",
    metadata: {
      restock_condition: parsed.data.restockCondition,
      refund_amount: parsed.data.refundAmount,
    },
  });

  revalidatePath(buildLocalePath(locale, "/operations/returns"));
  redirect(buildLocalePath(locale, `/operations/returns/${parsed.data.returnId}`));
}

export async function createPromotionAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const parsed = createPromotionSchema.safeParse({
    tenantId: formData.get("tenantId"),
    code: formData.get("code"),
    name: formData.get("name"),
    channelScope: formData.getAll("channelScope").map((value) => value.toString()),
    priority: formData.get("priority"),
    exclusivityMode: formData.get("exclusivityMode"),
    discountType: formData.get("discountType"),
    discountValue: formData.get("discountValue"),
    minSubtotal: formData.get("minSubtotal"),
  });

  if (!parsed.success) {
    redirect(buildLocalePath(locale, "/operations/promotions"));
  }

  await requireTenantRole(parsed.data.tenantId, managerRoles);
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("promotions")
    .insert({
      tenant_id: parsed.data.tenantId,
      code: parsed.data.code || null,
      name: parsed.data.name,
      channel_scope: parsed.data.channelScope,
      priority: parsed.data.priority,
      exclusivity_mode: parsed.data.exclusivityMode,
      is_active: true,
      config: {
        discountType: parsed.data.discountType,
        discountValue: parsed.data.discountValue,
        minSubtotal: parsed.data.minSubtotal,
        requiresCoupon: false,
      },
    })
    .select("id")
    .single();

  if (data?.id) {
    await logActivity({
      tenantId: parsed.data.tenantId,
      entityType: "promotion",
      entityId: data.id,
      actionType: "promotion_created",
      metadata: {
        channel_scope: parsed.data.channelScope,
      },
    });
  }

  revalidatePath(buildLocalePath(locale, "/operations/promotions"));
  redirect(buildLocalePath(locale, "/operations/promotions"));
}

export async function createCouponCodeAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const parsed = createCouponCodeSchema.safeParse({
    tenantId: formData.get("tenantId"),
    promotionId: formData.get("promotionId"),
    code: formData.get("code"),
    usageLimit: formData.get("usageLimit") || null,
    perCustomerLimit: formData.get("perCustomerLimit") || null,
  });

  if (!parsed.success) {
    redirect(buildLocalePath(locale, "/operations/promotions"));
  }

  await requireTenantRole(parsed.data.tenantId, managerRoles);
  const admin = createSupabaseAdminClient();
  await admin.from("coupon_codes").insert({
    tenant_id: parsed.data.tenantId,
    promotion_id: parsed.data.promotionId,
    code: parsed.data.code.toUpperCase(),
    usage_limit: parsed.data.usageLimit,
    per_customer_limit: parsed.data.perCustomerLimit,
    is_active: true,
  });

  revalidatePath(buildLocalePath(locale, "/operations/promotions"));
  redirect(buildLocalePath(locale, "/operations/promotions"));
}

export async function createNotificationTemplateAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const parsed = createNotificationTemplateSchema.safeParse({
    tenantId: formData.get("tenantId"),
    eventKey: formData.get("eventKey"),
    locale: formData.get("templateLocale"),
    channel: formData.get("channel"),
    subject: formData.get("subject"),
    body: formData.get("body"),
  });

  if (!parsed.success) {
    redirect(buildLocalePath(locale, "/operations/notifications"));
  }

  await requireTenantRole(parsed.data.tenantId, managerRoles);
  const admin = createSupabaseAdminClient();
  await admin.from("notification_templates").insert({
    tenant_id: parsed.data.tenantId,
    event_key: parsed.data.eventKey,
    locale: parsed.data.locale,
    channel: parsed.data.channel,
    subject: parsed.data.subject || null,
    body: parsed.data.body,
    is_active: true,
  });

  revalidatePath(buildLocalePath(locale, "/operations/notifications"));
  redirect(buildLocalePath(locale, "/operations/notifications"));
}

export async function triggerNotificationEventAction(formData: FormData) {
  const locale = (formData.get("locale")?.toString() || "en") as Locale;
  const tenantId = formData.get("tenantId")?.toString() || "";
  const eventKey = formData.get("eventKey")?.toString() || "";
  const recipient = formData.get("recipient")?.toString() || null;

  if (!tenantId || !eventKey) {
    redirect(buildLocalePath(locale, "/operations/notifications"));
  }

  await requireTenantRole(tenantId, memberRoles);
  const admin = createSupabaseAdminClient();
  const templates = await listNotificationTemplates(tenantId);
  const { data: event } = await admin
    .from("notification_events")
    .insert({
      tenant_id: tenantId,
      event_key: eventKey,
      entity_type: "manual_notification",
      payload: {
        recipient,
      },
    })
    .select("id")
    .single();

  if (event?.id) {
    const deliveries = buildNotificationDeliveries({
      eventKey,
      recipient,
      templates: templates
        .filter((template) => template.event_key === eventKey)
        .map((template) => ({
          id: template.id,
          channel: template.channel,
          is_active: template.is_active,
        })),
    });

    if (deliveries.length > 0) {
      await admin.from("notification_deliveries").insert(
        deliveries.map((delivery) => ({
          tenant_id: tenantId,
          notification_event_id: event.id,
          ...delivery,
        })),
      );
    }

    await logActivity({
      tenantId,
      entityType: "notification_event",
      entityId: event.id,
      actionType: "notification_event_created",
      metadata: {
        event_key: eventKey,
        delivery_count: deliveries.length,
      },
    });
  }

  revalidatePath(buildLocalePath(locale, "/operations/notifications"));
  redirect(buildLocalePath(locale, "/operations/notifications"));
}
