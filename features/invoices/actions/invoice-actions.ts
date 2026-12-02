"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";

import {
  invoiceDraftSchema,
  paymentSchema,
  reminderSendSchema,
  reminderSettingsSchema,
  type InvoiceDraftValues,
  type PaymentFormValues,
  type ReminderSendValues,
  type ReminderSettingsValues,
} from "@/features/invoices/schemas";
import {
  assertInvoiceMutationAccess,
  buildInvoiceDraftPayload,
  issueInvoiceServerSide,
} from "@/features/invoices/server/service";
import { buildDuplicateDraftInput } from "@/features/invoices/server/engine";
import { canSendReminder, resolveReminderFee } from "@/features/invoices/server/rules";
import type { InvoiceDraftInput } from "@/features/invoices/types";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type ActionError = { status: "error"; message: string };

async function requireAuthenticatedActor() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("forbidden");
  }

  return user;
}

function buildDraftInvoicePayload(
  tenantId: string,
  values: InvoiceDraftValues,
  payload: Awaited<ReturnType<typeof buildInvoiceDraftPayload>>,
) {
  return {
    tenant_id: tenantId,
    branch_id: values.branchId,
    customer_id: values.customerId,
    payment_terms_id: values.paymentTermsId ?? payload.resolvedPaymentTermsId ?? null,
    sales_channel: "invoice",
    issue_date: values.issueDate,
    due_date: values.dueDate ?? payload.resolvedDueDate,
    document_locale: payload.resolvedLocale,
    locale_code: payload.resolvedLocale,
    reference_number: values.referenceNumber || null,
    customer_note: values.customerNote || null,
    internal_note: values.internalNote || null,
    currency_code: values.currencyCode ?? "CHF",
    subtotal_amount: payload.summary.subtotal,
    line_discount_amount_total: payload.summary.lineDiscountTotal,
    invoice_discount_amount: payload.summary.invoiceDiscount,
    invoice_discount_type: values.invoiceDiscountType ?? null,
    invoice_discount_value: Number(values.invoiceDiscountValue ?? 0),
    discount_amount: payload.summary.discount,
    tax_amount: payload.summary.tax,
    total_amount: payload.summary.total,
    balance_amount: payload.summary.balance,
  };
}

export async function saveInvoiceDraftAction(params: {
  locale: Locale;
  tenantId: string;
  invoiceId?: string;
  values: InvoiceDraftValues;
}) {
  try {
    const actor = await requireAuthenticatedActor();
    await assertInvoiceMutationAccess(params.tenantId, actor.id);

    const parsed = invoiceDraftSchema.safeParse(params.values);
    if (!parsed.success) return { status: "error", message: "validation" } satisfies ActionError;

    const admin = createSupabaseAdminClient();
    const payload = await buildInvoiceDraftPayload(params.tenantId, parsed.data);

    const invoicePayload = buildDraftInvoicePayload(params.tenantId, parsed.data, payload);

    if (params.invoiceId) {
      const { data: current, error: currentError } = await admin
        .from("invoices")
        .select("id, status")
        .eq("tenant_id", params.tenantId)
        .eq("id", params.invoiceId)
        .maybeSingle();
      if (currentError || !current) return { status: "error", message: "save-failed" } satisfies ActionError;
      if (current.status !== "draft") return { status: "error", message: "issued-readonly" } satisfies ActionError;

      const { error } = await admin
        .from("invoices")
        .update(invoicePayload)
        .eq("tenant_id", params.tenantId)
        .eq("id", params.invoiceId);
      if (error) return { status: "error", message: "save-failed" } satisfies ActionError;

      const { error: deleteError } = await admin
        .from("invoice_lines")
        .delete()
        .eq("tenant_id", params.tenantId)
        .eq("invoice_id", params.invoiceId);
      if (deleteError) return { status: "error", message: "save-failed" } satisfies ActionError;

      const { error: lineError } = await admin.from("invoice_lines").insert(
        payload.snapshot.lines.map((line, index) => ({
          tenant_id: params.tenantId,
          invoice_id: params.invoiceId,
          sort_order: index,
          line_no: index + 1,
          line_type: line.lineType,
          item_id: line.itemId,
          description: line.description,
          quantity: line.quantity,
          unit_snapshot: line.unitSnapshot,
          unit_price: line.unitPrice,
          discount_type: line.discountType,
          discount_value: line.discountValue,
          tax_profile_id: line.taxProfileId,
          tax_rate: line.taxRate,
          line_subtotal: payload.calculatedLines[index].lineSubtotal,
          line_discount_amount: payload.calculatedLines[index].lineDiscountAmount,
          line_tax_amount: payload.calculatedLines[index].lineTaxAmount,
          line_total: payload.calculatedLines[index].lineTotal,
          source_inventory_location_id: line.sourceInventoryLocationId ?? null,
          metadata: line.metadata ?? {},
        })),
      );
      if (lineError) return { status: "error", message: "save-failed" } satisfies ActionError;

      revalidatePath(buildLocalePath(params.locale, "/sales/invoices"));
      redirect(buildLocalePath(params.locale, `/sales/invoices/${params.invoiceId}`));
    }

    const { data: created, error } = await admin
      .from("invoices")
      .insert(invoicePayload)
      .select("id")
      .single();
    if (error || !created) return { status: "error", message: "save-failed" } satisfies ActionError;

    const { error: lineError } = await admin.from("invoice_lines").insert(
      payload.snapshot.lines.map((line, index) => ({
        tenant_id: params.tenantId,
        invoice_id: created.id,
        sort_order: index,
        line_no: index + 1,
        line_type: line.lineType,
        item_id: line.itemId,
        description: line.description,
        quantity: line.quantity,
        unit_snapshot: line.unitSnapshot,
        unit_price: line.unitPrice,
        discount_type: line.discountType,
        discount_value: line.discountValue,
        tax_profile_id: line.taxProfileId,
        tax_rate: line.taxRate,
        line_subtotal: payload.calculatedLines[index].lineSubtotal,
        line_discount_amount: payload.calculatedLines[index].lineDiscountAmount,
        line_tax_amount: payload.calculatedLines[index].lineTaxAmount,
        line_total: payload.calculatedLines[index].lineTotal,
        source_inventory_location_id: line.sourceInventoryLocationId ?? null,
        metadata: line.metadata ?? {},
      })),
    );
    if (lineError) return { status: "error", message: "save-failed" } satisfies ActionError;

    revalidatePath(buildLocalePath(params.locale, "/sales/invoices"));
    redirect(buildLocalePath(params.locale, `/sales/invoices/${created.id}`));
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof Error) {
      return { status: "error", message: error.message } satisfies ActionError;
    }

    return { status: "error", message: "save-failed" } satisfies ActionError;
  }
}

export async function issueInvoiceAction(params: {
  locale: Locale;
  tenantId: string;
  invoiceId: string;
}) {
  try {
    const actor = await requireAuthenticatedActor();
    await issueInvoiceServerSide({ ...params, actorId: actor.id });
    revalidatePath(buildLocalePath(params.locale, "/settings/subscription"));
    redirect(buildLocalePath(params.locale, `/sales/invoices/${params.invoiceId}`));
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof Error) {
      return { status: "error", message: error.message } satisfies ActionError;
    }
    return { status: "error", message: "issue-failed" } satisfies ActionError;
  }
}

export async function recordInvoicePaymentAction(params: {
  locale: Locale;
  tenantId: string;
  invoiceId: string;
  values: PaymentFormValues;
}) {
  try {
    const actor = await requireAuthenticatedActor();
    await assertInvoiceMutationAccess(params.tenantId, actor.id);

    const parsed = paymentSchema.safeParse(params.values);
    if (!parsed.success) return { status: "error", message: "validation" } satisfies ActionError;

    const admin = createSupabaseAdminClient();
    const { data: invoice, error: invoiceError } = await admin
      .from("invoices")
      .select("id, tenant_id, status, balance_amount")
      .eq("tenant_id", params.tenantId)
      .eq("id", params.invoiceId)
      .maybeSingle();
    if (invoiceError || !invoice) return { status: "error", message: "invoice-not-found" } satisfies ActionError;
    if (invoice.status === "draft") return { status: "error", message: "payment-failed" } satisfies ActionError;
    if (parsed.data.amount > Number(invoice.balance_amount)) {
      return { status: "error", message: "payment-exceeds-balance" } satisfies ActionError;
    }

    const { error } = await admin.rpc("apply_invoice_payment", {
      p_invoice_id: params.invoiceId,
      p_actor_id: actor.id,
      p_payment_date: parsed.data.paymentDate,
      p_payment_method: parsed.data.method,
      p_amount: parsed.data.amount,
      p_reference: parsed.data.reference || null,
      p_notes: parsed.data.notes || null,
    });
    if (error) return { status: "error", message: "payment-failed" } satisfies ActionError;

    revalidatePath(buildLocalePath(params.locale, `/sales/invoices/${params.invoiceId}`));
    revalidatePath(buildLocalePath(params.locale, "/sales/payments"));
    revalidatePath(buildLocalePath(params.locale, "/sales/invoices"));
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof Error) {
      return { status: "error", message: error.message } satisfies ActionError;
    }

    return { status: "error", message: "payment-failed" } satisfies ActionError;
  }
}

export async function saveReminderSettingsAction(params: {
  locale: Locale;
  tenantId: string;
  values: ReminderSettingsValues;
}) {
  try {
    const actor = await requireAuthenticatedActor();
    await assertInvoiceMutationAccess(params.tenantId, actor.id);

    const parsed = reminderSettingsSchema.safeParse(params.values);
    if (!parsed.success) return { status: "error", message: "validation" } satisfies ActionError;

    const admin = createSupabaseAdminClient();
    const { error } = await admin.from("reminder_settings").upsert(
      {
        tenant_id: params.tenantId,
        default_fee: parsed.data.defaultFee,
        interval_days: parsed.data.intervalDays,
        sender_name: parsed.data.senderName || null,
        sender_email: parsed.data.senderEmail || null,
      },
      { onConflict: "tenant_id" },
    );
    if (error) return { status: "error", message: "save-failed" } satisfies ActionError;

    revalidatePath(buildLocalePath(params.locale, "/sales/reminders/settings"));
    redirect(buildLocalePath(params.locale, "/sales/reminders/settings"));
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof Error) {
      return { status: "error", message: error.message } satisfies ActionError;
    }

    return { status: "error", message: "save-failed" } satisfies ActionError;
  }
}

export async function sendReminderAction(params: {
  locale: Locale;
  tenantId: string;
  invoiceId: string;
  values: ReminderSendValues;
}) {
  try {
    const actor = await requireAuthenticatedActor();
    await assertInvoiceMutationAccess(params.tenantId, actor.id);

    const parsed = reminderSendSchema.safeParse(params.values);
    if (!parsed.success) return { status: "error", message: "validation" } satisfies ActionError;

    const admin = createSupabaseAdminClient();
    const [
      { data: invoice, error: invoiceError },
      { data: settings, error: settingsError },
      { data: lastReminder, error: lastReminderError },
    ] = await Promise.all([
      admin
        .from("invoices")
        .select("id, tenant_id, document_locale, reminder_fee_override, customer_id, status, balance_amount, due_date")
        .eq("tenant_id", params.tenantId)
        .eq("id", params.invoiceId)
        .maybeSingle(),
      admin
        .from("reminder_settings")
        .select("default_fee, interval_days")
        .eq("tenant_id", params.tenantId)
        .maybeSingle(),
      admin
        .from("reminder_logs")
        .select("created_at")
        .eq("tenant_id", params.tenantId)
        .eq("invoice_id", params.invoiceId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    if (invoiceError || !invoice || settingsError || lastReminderError) {
      return { status: "error", message: "reminder-failed" } satisfies ActionError;
    }

    const { data: customer, error: customerError } = await admin
      .from("customers")
      .select("reminder_fee_override, reminders_disabled")
      .eq("tenant_id", params.tenantId)
      .eq("id", invoice.customer_id)
      .maybeSingle();
    if (customerError) return { status: "error", message: "reminder-failed" } satisfies ActionError;

    const reminderEligibility = canSendReminder({
      status: invoice.status,
      balanceAmount: Number(invoice.balance_amount),
      dueDate: invoice.due_date,
      remindersDisabled: Boolean(customer?.reminders_disabled),
      intervalDays: Number(settings?.interval_days ?? 7),
      lastReminderAt: lastReminder?.created_at ?? null,
    });
    if (!reminderEligibility.allowed) {
      return { status: "error", message: reminderEligibility.reason } satisfies ActionError;
    }

    const feeAmount = resolveReminderFee({
      invoiceFeeOverride:
        typeof invoice.reminder_fee_override === "number" ? Number(invoice.reminder_fee_override) : null,
      customerFeeOverride:
        typeof customer?.reminder_fee_override === "number" ? Number(customer.reminder_fee_override) : null,
      tenantFee: typeof settings?.default_fee === "number" ? Number(settings.default_fee) : 0,
    });

    // TODO(v4): implement reminder rendering + send_via delivery behavior. Phase 1 persists reminder metadata only.
    void parsed.data.sendVia;
    void parsed.data.reminderLevel;

    const { error } = await admin.rpc("log_invoice_reminder", {
      p_invoice_id: params.invoiceId,
      p_actor_id: actor.id,
      p_locale_snapshot: invoice.document_locale,
      p_fee_amount: feeAmount,
      p_notes: parsed.data.notes || null,
    });
    if (error) return { status: "error", message: "reminder-failed" } satisfies ActionError;

    revalidatePath(buildLocalePath(params.locale, "/sales/reminders"));
    revalidatePath(buildLocalePath(params.locale, `/sales/invoices/${params.invoiceId}`));
    revalidatePath(buildLocalePath(params.locale, "/sales/invoices"));
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof Error) {
      return { status: "error", message: error.message } satisfies ActionError;
    }

    return { status: "error", message: "reminder-failed" } satisfies ActionError;
  }
}

export async function duplicateInvoiceAction(params: {
  locale: Locale;
  tenantId: string;
  invoiceId: string;
  options?: {
    copyNotes?: boolean;
    refreshPrices?: boolean;
    refreshTaxes?: boolean;
    refreshCustomerDefaults?: boolean;
    copyCustomLines?: boolean;
  };
}) {
  try {
    const actor = await requireAuthenticatedActor();
    await assertInvoiceMutationAccess(params.tenantId, actor.id);

    const admin = createSupabaseAdminClient();
    const [
      { data: invoice, error: invoiceError },
      { data: lines, error: linesError },
    ] = await Promise.all([
      admin
        .from("invoices")
        .select("id, branch_id, customer_id, payment_terms_id, issue_date, due_date, document_locale, currency_code, invoice_discount_type, invoice_discount_value, reference_number, customer_note, internal_note")
        .eq("tenant_id", params.tenantId)
        .eq("id", params.invoiceId)
        .maybeSingle(),
      admin
        .from("invoice_lines")
        .select("item_id, line_type, description, quantity, unit_snapshot, unit_price, discount_type, discount_value, tax_profile_id, source_inventory_location_id, metadata")
        .eq("tenant_id", params.tenantId)
        .eq("invoice_id", params.invoiceId)
        .order("sort_order"),
    ]);

    if (invoiceError || !invoice || linesError) {
      return { status: "error", message: "invoice-not-found" } satisfies ActionError;
    }

    const duplicatedValues: InvoiceDraftInput = {
      branchId: invoice.branch_id,
      customerId: invoice.customer_id,
      issueDate: new Date().toISOString().slice(0, 10),
      dueDate: invoice.due_date,
      paymentTermsId: invoice.payment_terms_id,
      locale: invoice.document_locale,
      currencyCode: invoice.currency_code,
      invoiceDiscountType: invoice.invoice_discount_type,
      invoiceDiscountValue: Number(invoice.invoice_discount_value ?? 0),
      referenceNumber: invoice.reference_number ?? "",
      customerNote: invoice.customer_note ?? "",
      internalNote: invoice.internal_note ?? "",
      lines: (lines ?? []).map((line) => ({
        itemId: line.item_id,
        lineType: line.line_type,
        description: line.description,
        quantity: Number(line.quantity),
        unitSnapshot: line.unit_snapshot,
        unitPrice: Number(line.unit_price),
        discountType: line.discount_type,
        discountValue: Number(line.discount_value),
        taxProfileId: line.tax_profile_id,
        sourceInventoryLocationId: line.source_inventory_location_id,
        metadata: (line.metadata as Record<string, unknown> | null) ?? undefined,
      })),
    };

    const duplicateInput = buildDuplicateDraftInput({
      source: duplicatedValues,
      options: params.options,
      refreshed: {
        issueDate: new Date().toISOString().slice(0, 10),
      },
    });

    const payload = await buildInvoiceDraftPayload(params.tenantId, duplicateInput);
    const { data: created, error: createError } = await admin
      .from("invoices")
      .insert(buildDraftInvoicePayload(params.tenantId, duplicateInput as InvoiceDraftValues, payload))
      .select("id")
      .single();

    if (createError || !created) {
      return { status: "error", message: "save-failed" } satisfies ActionError;
    }

    const { error: lineInsertError } = await admin.from("invoice_lines").insert(
      payload.snapshot.lines.map((line, index) => ({
        tenant_id: params.tenantId,
        invoice_id: created.id,
        sort_order: index,
        line_no: index + 1,
        line_type: line.lineType,
        item_id: line.itemId,
        description: line.description,
        quantity: line.quantity,
        unit_snapshot: line.unitSnapshot,
        unit_price: line.unitPrice,
        discount_type: line.discountType,
        discount_value: line.discountValue,
        tax_profile_id: line.taxProfileId,
        tax_rate: line.taxRate,
        line_subtotal: payload.calculatedLines[index].lineSubtotal,
        line_discount_amount: payload.calculatedLines[index].lineDiscountAmount,
        line_tax_amount: payload.calculatedLines[index].lineTaxAmount,
        line_total: payload.calculatedLines[index].lineTotal,
        source_inventory_location_id: line.sourceInventoryLocationId ?? null,
        metadata: line.metadata ?? {},
      })),
    );

    if (lineInsertError) {
      return { status: "error", message: "save-failed" } satisfies ActionError;
    }

    revalidatePath(buildLocalePath(params.locale, "/sales/invoices"));
    redirect(buildLocalePath(params.locale, `/sales/invoices/${created.id}`));
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof Error) {
      return { status: "error", message: error.message } satisfies ActionError;
    }

    return { status: "error", message: "save-failed" } satisfies ActionError;
  }
}
