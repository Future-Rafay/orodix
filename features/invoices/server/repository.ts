import { cache } from "react";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchAllRows, ilikeValue } from "@/lib/postgrest";
import type { CustomerRecord } from "@/features/customers/types";
import type {
  ActivityLogRecord,
  DocumentDeliveryLogRecord,
  InvoiceLineRecord,
  InvoicePaymentRecord,
  InvoiceRecord,
  InvoiceStatusHistoryRecord,
  InvoiceWorkflowSettingsRecord,
  ReminderLogRecord,
  ReminderSettingsRecord,
  SubscriptionRecord,
  SubscriptionUsageRecord,
} from "@/features/invoices/types";
import type { BranchSummary } from "@/features/tenant/types";
import type {
  CatalogCategoryRecord,
  ItemRecord,
  TaxProfileRecord,
} from "@/features/catalog/types";
import type {
  CustomerGroupRecord,
  PaymentTermRecord,
} from "@/features/customers/types";
import { filterInvoiceSelectableItems } from "@/features/invoices/server/item-selector";
import { todayIn } from "@/lib/dates";
import { takeSingle } from "@/lib/utils";


export const getInvoiceLookups = cache(async function getInvoiceLookups(
  tenantId: string,
) {
  const supabase = await createSupabaseServerClient();

  const [
    { data: branches, error: branchError },
    { data: customers, error: customerError },
    { data: customerGroups, error: customerGroupError },
    { data: items, error: itemError },
    { data: categories, error: categoryError },
    { data: taxes, error: taxError },
    { data: paymentTerms, error: paymentError },
    { data: customerItemPrices, error: customerItemPriceError },
    { data: customerGroupItemPrices, error: customerGroupItemPriceError },
  ] = await Promise.all([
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
        .order("display_name")
        .order("id")
        .range(from, to),
    ).then((data) => ({ data, error: null })),
    supabase
      .from("customer_groups")
      .select(
        "id, tenant_id, name, default_discount_percent, is_active, created_at, updated_at",
      )
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("name"),
    fetchAllRows((from, to) =>
      supabase
        .from("catalog_items")
        .select(
          "id, tenant_id, sku, barcode, item_type, name_translations, description_translations, category_id, subcategory_id, unit_of_measure, tax_profile_id, base_price, cost_price, track_inventory, allow_negative_stock, reorder_level, is_active, image_path, created_at, updated_at",
        )
        .eq("tenant_id", tenantId)
        .eq("is_active", true)
        .eq("allow_sales_invoice", true)
        .order("sku")
        .order("id")
        .range(from, to),
    ).then((data) => ({ data, error: null })),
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
      .from("tax_profiles")
      .select(
        "id, tenant_id, code, name, rate_percent, mode, is_default, is_active, created_at, updated_at",
      )
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("is_default", { ascending: false })
      .order("name"),
    supabase
      .from("payment_terms")
      .select(
        "id, tenant_id, name, days_due, description, is_default, is_active, created_at, updated_at",
      )
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("is_default", { ascending: false })
      .order("days_due"),
    fetchAllRows((from, to) =>
      supabase
        .from("customer_item_prices")
        .select("customer_id, item_id, fixed_price, discount_percent")
        .eq("tenant_id", tenantId)
        .order("customer_id")
        .order("item_id")
        .range(from, to),
    ).then((data) => ({ data, error: null })),
    fetchAllRows((from, to) =>
      supabase
        .from("customer_group_item_prices")
        .select("customer_group_id, item_id, fixed_price, discount_percent")
        .eq("tenant_id", tenantId)
        .order("customer_group_id")
        .order("item_id")
        .range(from, to),
    ).then((data) => ({ data, error: null })),
  ]);

  if (branchError) throw branchError;
  if (customerError) throw customerError;
  if (customerGroupError) throw customerGroupError;
  if (itemError) throw itemError;
  if (categoryError) throw categoryError;
  if (taxError) throw taxError;
  if (paymentError) throw paymentError;
  if (customerItemPriceError) throw customerItemPriceError;
  if (customerGroupItemPriceError) throw customerGroupItemPriceError;

  return {
    branches: (branches ?? []).map((branch) => ({
      id: branch.id,
      code: branch.code,
      name: branch.name,
      isDefault: branch.is_default,
    })) as BranchSummary[],
    customers: (customers ?? []) as CustomerRecord[],
    customerGroups: (customerGroups ?? []) as CustomerGroupRecord[],
    items: filterInvoiceSelectableItems((items ?? []) as ItemRecord[]),
    categories: (categories ?? []) as CatalogCategoryRecord[],
    taxProfiles: (taxes ?? []) as TaxProfileRecord[],
    paymentTerms: (paymentTerms ?? []) as PaymentTermRecord[],
    customerItemPrices: (customerItemPrices ?? []) as Array<{
      customer_id: string;
      item_id: string;
      fixed_price: number | null;
      discount_percent: number | null;
    }>,
    customerGroupItemPrices: (customerGroupItemPrices ?? []) as Array<{
      customer_group_id: string;
      item_id: string;
      fixed_price: number | null;
      discount_percent: number | null;
    }>,
  };
});

export async function listInvoices(params: {
  tenantId: string;
  search?: string;
  status?: string;
  overdueOnly?: boolean;
  branchId?: string;
  customerId?: string;
  channel?: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("invoices")
    .select(
      "id, tenant_id, branch_id, customer_id, payment_terms_id, status, sales_channel, document_number, issue_date, due_date, document_locale, locale_code, reference_number, customer_note, internal_note, currency_code, subtotal_amount, line_discount_amount_total, invoice_discount_amount, invoice_discount_type, invoice_discount_value, discount_amount, tax_amount, fee_amount, total_amount, paid_amount, balance_amount, reminder_fee_override, issued_at, issued_by, sent_at, last_emailed_at, last_printed_at, email_recipient_snapshot, voided_at, snapshot_data, created_at, updated_at, customer:customers(display_name, customer_code, email), branch:branches(name, code)",
    )
    .eq("tenant_id", params.tenantId)
    .order("created_at", { ascending: false });

  if (params.status) {
    query = query.eq("status", params.status);
  }

  if (params.overdueOnly) {
    query = query
      .in("status", ["issued", "partially_paid", "overdue"])
      .lt("due_date", todayIn());
  }

  if (params.branchId) {
    query = query.eq("branch_id", params.branchId);
  }

  if (params.customerId) {
    query = query.eq("customer_id", params.customerId);
  }

  if (params.channel) {
    query = query.eq("sales_channel", params.channel);
  }

  if (params.dateFrom) {
    query = query.gte("issue_date", params.dateFrom);
  }

  if (params.dateTo) {
    query = query.lte("issue_date", params.dateTo);
  }

  if (params.search?.trim()) {
    const term = params.search.trim();
    query = query.or(
      `document_number.ilike.${ilikeValue(term)},reference_number.ilike.${ilikeValue(term)}`,
    );
  }

  const { data, error } = await query;
  if (error) throw error;
  const invoices = (data ?? []).map((invoice) => ({
    ...invoice,
    customer: takeSingle(
      invoice.customer as
        | { display_name: string; customer_code: string; email: string }[]
        | null,
    ),
    branch: takeSingle(
      invoice.branch as { name: string; code: string }[] | null,
    ),
  })) as Array<
    InvoiceRecord & {
      customer?: { display_name: string; customer_code: string; email: string };
      branch?: { name: string; code: string };
    }
  >;

  const invoiceIds = invoices.map((invoice) => invoice.id);
  if (invoiceIds.length === 0) {
    return invoices;
  }

  const { data: reminders, error: reminderError } = await supabase
    .from("reminder_logs")
    .select("invoice_id, created_at")
    .eq("tenant_id", params.tenantId)
    .in("invoice_id", invoiceIds)
    .order("created_at", { ascending: false });
  if (reminderError) throw reminderError;

  const lastReminderMap = new Map<string, string>();
  for (const reminder of reminders ?? []) {
    if (!lastReminderMap.has(reminder.invoice_id)) {
      lastReminderMap.set(reminder.invoice_id, reminder.created_at);
    }
  }

  return invoices.map((invoice) => ({
    ...invoice,
    last_reminder_at: lastReminderMap.get(invoice.id) ?? null,
  }));
}

export async function getInvoiceById(tenantId: string, invoiceId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("invoices")
    .select(
      "id, tenant_id, branch_id, customer_id, payment_terms_id, status, sales_channel, document_number, issue_date, due_date, document_locale, locale_code, reference_number, customer_note, internal_note, currency_code, subtotal_amount, line_discount_amount_total, invoice_discount_amount, invoice_discount_type, invoice_discount_value, discount_amount, tax_amount, fee_amount, total_amount, paid_amount, balance_amount, reminder_fee_override, issued_at, issued_by, sent_at, email_recipient_snapshot, voided_at, snapshot_data, created_at, updated_at",
    )
    .eq("tenant_id", tenantId)
    .eq("id", invoiceId)
    .maybeSingle();
  if (error) throw error;
  return data as InvoiceRecord | null;
}

export async function getInvoiceDeliveryContext(
  tenantId: string,
  invoiceId: string,
) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("invoices")
    .select(
      "id, tenant_id, branch_id, customer_id, payment_terms_id, status, sales_channel, document_number, issue_date, due_date, document_locale, locale_code, reference_number, customer_note, internal_note, currency_code, subtotal_amount, line_discount_amount_total, invoice_discount_amount, invoice_discount_type, invoice_discount_value, discount_amount, tax_amount, fee_amount, total_amount, paid_amount, balance_amount, reminder_fee_override, issued_at, issued_by, sent_at, last_emailed_at, last_printed_at, email_recipient_snapshot, voided_at, snapshot_data, created_at, updated_at, customer:customers(id, display_name, legal_name, email, preferred_locale, billing_address), branch:branches(name, code)",
    )
    .eq("tenant_id", tenantId)
    .eq("id", invoiceId)
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    return null;
  }

  return {
    ...(data as InvoiceRecord),
    customer: takeSingle(
      data.customer as Array<{
        id: string;
        display_name: string;
        legal_name: string | null;
        email: string;
        preferred_locale: string;
        billing_address: Record<string, unknown> | null;
      }> | null,
    ),
    branch: takeSingle(
      data.branch as Array<{ name: string; code: string }> | null,
    ),
  };
}

export async function getInvoiceLines(tenantId: string, invoiceId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("invoice_lines")
    .select(
      "id, tenant_id, invoice_id, sort_order, line_no, line_type, item_id, description, quantity, unit_snapshot, unit_price, discount_type, discount_value, tax_profile_id, tax_rate, line_subtotal, line_discount_amount, line_tax_amount, line_total, source_inventory_location_id, metadata, line_snapshot, created_at",
    )
    .eq("tenant_id", tenantId)
    .eq("invoice_id", invoiceId)
    .order("sort_order");
  if (error) throw error;
  return (data ?? []) as InvoiceLineRecord[];
}

export async function getInvoicePayments(tenantId: string, invoiceId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("invoice_payments")
    .select(
      "id, tenant_id, invoice_id, payment_date, payment_method, amount, reference, notes, created_by, created_at",
    )
    .eq("tenant_id", tenantId)
    .eq("invoice_id", invoiceId)
    .order("payment_date", { ascending: false });
  if (error) throw error;
  return (data ?? []) as InvoicePaymentRecord[];
}

export async function getInvoiceStatusHistory(
  tenantId: string,
  invoiceId: string,
) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("invoice_status_history")
    .select("id, tenant_id, invoice_id, status, note, created_by, created_at")
    .eq("tenant_id", tenantId)
    .eq("invoice_id", invoiceId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as InvoiceStatusHistoryRecord[];
}

export async function getInvoiceReminderLogs(
  tenantId: string,
  invoiceId: string,
) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("reminder_logs")
    .select(
      "id, tenant_id, invoice_id, reminder_level, locale_snapshot, fee_amount, notes, created_by, created_at",
    )
    .eq("tenant_id", tenantId)
    .eq("invoice_id", invoiceId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as ReminderLogRecord[];
}

export async function getInvoiceActivityLog(
  tenantId: string,
  invoiceId: string,
) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("activity_log")
    .select(
      "id, tenant_id, entity_type, entity_id, action_type, actor_id, metadata, created_at",
    )
    .eq("tenant_id", tenantId)
    .eq("entity_type", "invoice")
    .eq("entity_id", invoiceId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as ActivityLogRecord[];
}

export async function getDocumentDeliveryLogs(
  tenantId: string,
  invoiceId: string,
) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("document_delivery_logs")
    .select(
      "id, tenant_id, sales_document_id, delivery_type, recipient_email, locale_code, document_type, document_id, channel, status, recipient, provider, provider_reference, error_message, metadata, created_by, created_at",
    )
    .eq("tenant_id", tenantId)
    .eq("document_type", "invoice")
    .eq("document_id", invoiceId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as DocumentDeliveryLogRecord[];
}

export async function getReminderSettings(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("reminder_settings")
    .select(
      "id, tenant_id, default_fee, interval_days, sender_name, sender_email, created_at, updated_at",
    )
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) throw error;
  return data as ReminderSettingsRecord | null;
}

export async function getInvoiceWorkflowSettings(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("invoice_workflow_settings")
    .select(
      "id, tenant_id, post_stock_on_issue, issued_template_version, created_at, updated_at",
    )
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) throw error;
  return data as InvoiceWorkflowSettingsRecord | null;
}

export async function listPayments(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("invoice_payments")
    .select(
      "id, tenant_id, invoice_id, payment_date, payment_method, amount, reference, notes, created_by, created_at, invoice:invoices(document_number, currency_code)",
    )
    .eq("tenant_id", tenantId)
    .order("payment_date", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((payment) => ({
    ...payment,
    invoice: takeSingle(
      payment.invoice as { document_number: string | null; currency_code: string }[] | null,
    ),
  })) as Array<
    InvoicePaymentRecord & { invoice?: { document_number: string | null; currency_code: string } }
  >;
}

export async function listOverdueInvoices(tenantId: string) {
  return listInvoices({ tenantId, overdueOnly: true });
}

export async function getSubscriptionSnapshot(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const usageMonth = `${new Date().toISOString().slice(0, 7)}-01`;
  const [
    { data: subscription, error: subscriptionError },
    { data: usage, error: usageError },
    { count: userCount, error: userError },
    { count: itemCount, error: itemError },
  ] = await Promise.all([
    supabase
      .from("tenant_subscriptions")
      .select(
        "id, tenant_id, monthly_invoice_quota, status, current_period_start, created_at",
      )
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    supabase
      .from("subscription_usage_counters")
      .select(
        "id, tenant_id, usage_month, invoices_issued, created_at, updated_at",
      )
      .eq("tenant_id", tenantId)
      .eq("usage_month", usageMonth)
      .maybeSingle(),
    supabase
      .from("tenant_memberships")
      .select("*", { count: "exact", head: true })
      .eq("tenant_id", tenantId),
    supabase
      .from("catalog_items")
      .select("*", { count: "exact", head: true })
      .eq("tenant_id", tenantId),
  ]);

  if (subscriptionError) throw subscriptionError;
  if (usageError) throw usageError;
  if (userError) throw userError;
  if (itemError) throw itemError;

  return {
    subscription: subscription as SubscriptionRecord | null,
    usage: usage as SubscriptionUsageRecord | null,
    userCount: userCount ?? 0,
    itemCount: itemCount ?? 0,
    usageMonth,
  };
}
