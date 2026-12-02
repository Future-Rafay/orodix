import { revalidatePath } from "next/cache";

import {
  calculateInvoiceLine,
  calculateInvoiceSummary,
  resolveInvoiceDueDate,
  resolveLineDiscount,
  resolveLinePrice,
} from "@/features/invoices/server/engine";
import { buildInvoiceInventoryMovements, buildInvoiceIssueAmounts } from "@/features/invoices/server/issue";
import { getItemInvoiceDescription } from "@/features/catalog/display";
import type { InvoiceDraftInput } from "@/features/invoices/types";
import type { Locale } from "@/lib/i18n";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildLocalePath } from "@/lib/auth/paths";

function round(value: number) {
  return Number(value.toFixed(2));
}

function nullableNumber(value: unknown) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : null;
}

export async function assertInvoiceMutationAccess(tenantId: string, userId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("is_active", true)
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data || !["owner", "admin", "manager"].includes(data.role)) {
    throw new Error("forbidden");
  }
}

export async function buildInvoiceDraftPayload(tenantId: string, values: InvoiceDraftInput) {
  const admin = createSupabaseAdminClient();
  const [
    { data: customer, error: customerError },
    { data: tenant, error: tenantError },
    { data: branch, error: branchError },
    { data: workflowSettings, error: workflowSettingsError },
    { data: paymentTerms, error: paymentTermsError },
  ] = await Promise.all([
    admin
      .from("customers")
      .select("id, display_name, legal_name, email, phone, tax_number, billing_address, default_discount_percent, preferred_locale, default_payment_terms_id, customer_group_id, reminder_fee_override")
      .eq("tenant_id", tenantId)
      .eq("id", values.customerId)
      .maybeSingle(),
    admin.from("tenants").select("id, name, slug, default_locale, default_payment_terms_id").eq("id", tenantId).maybeSingle(),
    admin.from("branches").select("id, code, name").eq("tenant_id", tenantId).eq("id", values.branchId).maybeSingle(),
    admin
      .from("invoice_workflow_settings")
      .select("post_stock_on_issue, issued_template_version")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    admin.from("payment_terms").select("id, name, days_due").eq("tenant_id", tenantId),
  ]);
  if (customerError || !customer) throw customerError ?? new Error("customer-not-found");
  if (tenantError || !tenant) throw tenantError ?? new Error("tenant-not-found");
  if (branchError || !branch) throw branchError ?? new Error("branch-not-found");
  if (workflowSettingsError) throw workflowSettingsError;
  if (paymentTermsError) throw paymentTermsError;

  const { data: customerGroup, error: customerGroupError } = customer.customer_group_id
    ? await admin
        .from("customer_groups")
        .select("id, default_discount_percent")
        .eq("tenant_id", tenantId)
        .eq("id", customer.customer_group_id)
        .maybeSingle()
    : { data: null, error: null };

  if (customerGroupError) {
    throw customerGroupError;
  }

  const itemIds = values.lines.map((line) => line.itemId).filter(Boolean) as string[];
  const taxIds = values.lines.map((line) => line.taxProfileId);

  const [
    { data: items, error: itemError },
    { data: taxes, error: taxError },
    { data: customerItemPrices, error: customerItemPriceError },
    { data: customerGroupItemPrices, error: customerGroupItemPriceError },
    { data: discountRules, error: discountRulesError },
  ] = await Promise.all([
    itemIds.length
      ? admin
          .from("catalog_items")
          .select("id, sku, item_type, name_translations, description_translations, base_price, unit_of_measure, tax_profile_id, track_inventory, allow_negative_stock, is_active, allow_sales_invoice")
          .eq("tenant_id", tenantId)
          .in("id", itemIds)
      : Promise.resolve({ data: [], error: null }),
    admin
      .from("tax_profiles")
      .select("id, name, rate_percent, mode, is_active")
      .eq("tenant_id", tenantId)
      .in("id", taxIds),
    itemIds.length
      ? admin
          .from("customer_item_prices")
          .select("item_id, fixed_price, discount_percent")
          .eq("tenant_id", tenantId)
          .eq("customer_id", customer.id)
          .in("item_id", itemIds)
      : Promise.resolve({ data: [], error: null }),
    itemIds.length && customer.customer_group_id
      ? admin
          .from("customer_group_item_prices")
          .select("item_id, fixed_price, discount_percent")
          .eq("tenant_id", tenantId)
          .eq("customer_group_id", customer.customer_group_id)
          .in("item_id", itemIds)
      : Promise.resolve({ data: [], error: null }),
    admin
      .from("discount_rules")
      .select("scope, customer_id, customer_group_id, item_id, discount_type, value, priority, created_at")
      .eq("tenant_id", tenantId)
      .eq("is_active", true),
  ]);
  if (itemError) throw itemError;
  if (taxError) throw taxError;
  if (customerItemPriceError) throw customerItemPriceError;
  if (customerGroupItemPriceError) throw customerGroupItemPriceError;
  if (discountRulesError) throw discountRulesError;

  const itemMap = new Map((items ?? []).map((item) => [item.id, item]));
  const taxMap = new Map((taxes ?? []).map((tax) => [tax.id, tax]));
  const paymentTermMap = new Map((paymentTerms ?? []).map((term) => [term.id, term]));
  const customerItemPriceMap = new Map(
    (customerItemPrices ?? []).map((entry) => [
      entry.item_id,
      {
        fixedPrice: nullableNumber(entry.fixed_price),
        discountPercent: nullableNumber(entry.discount_percent),
      },
    ]),
  );
  const customerGroupItemPriceMap = new Map(
    (customerGroupItemPrices ?? []).map((entry) => [
      entry.item_id,
      {
        fixedPrice: nullableNumber(entry.fixed_price),
        discountPercent: nullableNumber(entry.discount_percent),
      },
    ]),
  );

  const resolvedLocale = values.locale ?? customer.preferred_locale ?? (tenant.default_locale as Locale);
  const resolvedPaymentTermsId = values.paymentTermsId ?? customer.default_payment_terms_id ?? tenant.default_payment_terms_id ?? null;
  const resolvedPaymentTerms = resolvedPaymentTermsId ? paymentTermMap.get(resolvedPaymentTermsId) : null;
  const resolvedDueDate = resolveInvoiceDueDate({
    issueDate: values.issueDate,
    explicitDueDate: values.dueDate ?? null,
    invoicePaymentTermsDays: resolvedPaymentTerms ? Number(resolvedPaymentTerms.days_due) : null,
  });

  const normalizedLines = values.lines.map((line) => {
    const item = line.itemId ? itemMap.get(line.itemId) : null;
    if (line.itemId && !item) {
      throw new Error("item-not-found");
    }
    if (item && (!item.is_active || !item.allow_sales_invoice)) {
      throw new Error("item-not-sellable");
    }

    const taxProfileId = line.taxProfileId || item?.tax_profile_id;
    const tax = taxProfileId ? taxMap.get(taxProfileId) : null;
    if (!tax) {
      throw new Error("tax-profile-not-found");
    }
    if (!tax.is_active) {
      throw new Error("tax-profile-inactive");
    }

    const matchingDiscountRules = (discountRules ?? []).filter((rule) => {
      if (rule.item_id && rule.item_id !== item?.id) return false;
      if (rule.scope === "customer" && rule.customer_id !== customer.id) return false;
      if (rule.scope === "customer-group" && rule.customer_group_id !== customer.customer_group_id) return false;
      return true;
    });

    const customerItemPrice = item ? customerItemPriceMap.get(item.id) : null;
    const customerGroupItemPrice = item ? customerGroupItemPriceMap.get(item.id) : null;
    const pricingDiscountRules = [
      customerItemPrice?.discountPercent
        ? {
            scope: "customer" as const,
            type: "percent" as const,
            value: customerItemPrice.discountPercent,
            priority: 0,
          }
        : null,
      customerGroupItemPrice?.discountPercent
        ? {
            scope: "customer-group" as const,
            type: "percent" as const,
            value: customerGroupItemPrice.discountPercent,
            priority: 1,
          }
        : null,
      Number(customer.default_discount_percent) > 0
        ? {
            scope: "customer" as const,
            type: "percent" as const,
            value: Number(customer.default_discount_percent),
            priority: 10,
          }
        : null,
    ].filter((entry): entry is { scope: "customer" | "customer-group"; type: "percent"; value: number; priority: number } => Boolean(entry));

    const resolvedPrice = item
      ? resolveLinePrice({
          manualUnitPrice: line.manualUnitPrice,
          draftUnitPrice: Number(line.unitPrice || 0),
          basePrice: Number(item.base_price),
          fixedPrices: [
            customerItemPrice?.fixedPrice != null
              ? { scope: "customer", amount: customerItemPrice.fixedPrice }
              : null,
            customerGroupItemPrice?.fixedPrice != null
              ? { scope: "customer-group", amount: customerGroupItemPrice.fixedPrice }
              : null,
          ].filter((value): value is { scope: "customer" | "customer-group"; amount: number } => Boolean(value)),
          discountRules: pricingDiscountRules,
        })
      : { unitPrice: Number(line.unitPrice || 0), priceSource: "manual_override" as const, pricing: null };

    const automaticDiscount = matchingDiscountRules
      .sort((left, right) => Number(left.priority ?? 100) - Number(right.priority ?? 100))[0];
    const resolvedDiscount = resolveLineDiscount({
      manualDiscount: line.manualDiscount || Number(line.discountValue ?? 0) > 0,
      draftType: line.discountType,
      draftValue: Number(line.discountValue || 0),
      automatic: automaticDiscount
        ? {
            type: automaticDiscount.discount_type,
            value: Number(automaticDiscount.value),
            source:
              automaticDiscount.scope === "customer-group"
                ? "customer-group"
                : automaticDiscount.scope === "customer"
                  ? "customer"
                  : "customer",
            }
          : null,
    });

    const groupDefaultDiscount = Number(customerGroup?.default_discount_percent ?? 0);
    const resolvedDiscountWithGroupFallback =
      resolvedDiscount.discountSource === "none" && groupDefaultDiscount > 0
        ? {
            discountType: "percent" as const,
            discountValue: groupDefaultDiscount,
            discountSource: "customer-group" as const,
          }
        : null;

    const unitPrice = round(Number(resolvedPrice.unitPrice));
    const description = line.description || (item ? getItemInvoiceDescription(item, resolvedLocale) : "");
    const taxMode = line.taxMode ?? tax.mode ?? "exclusive";

    return {
      ...line,
      lineType: line.lineType ?? "item",
      description,
      unitSnapshot: line.unitSnapshot || String(item?.unit_of_measure ?? ""),
      unitPrice,
      discountType: resolvedDiscountWithGroupFallback?.discountType ?? resolvedDiscount.discountType,
      discountValue: resolvedDiscountWithGroupFallback?.discountValue ?? resolvedDiscount.discountValue,
      taxProfileId: taxProfileId!,
      taxRate: Number(tax.rate_percent),
      taxMode,
      item,
      tax,
      priceSource: resolvedPrice.priceSource,
      discountSource: resolvedDiscountWithGroupFallback?.discountSource ?? resolvedDiscount.discountSource,
    };
  });

  const calculatedLines = normalizedLines.map((line) =>
    calculateInvoiceLine({
      lineType: line.lineType,
      itemId: line.itemId,
      description: line.description,
      quantity: Number(line.quantity),
      unitSnapshot: line.unitSnapshot,
      unitPrice: Number(line.unitPrice),
      manualUnitPrice: line.manualUnitPrice,
      discountType: line.discountType,
      discountValue: Number(line.discountValue),
      manualDiscount: line.manualDiscount,
      taxProfileId: line.taxProfileId,
      taxRate: line.taxRate,
      taxMode: line.taxMode,
      sourceInventoryLocationId: line.sourceInventoryLocationId ?? null,
      metadata: {
        ...(line.metadata ?? {}),
        // A pinned line (issuing a saved draft) keeps the source it was priced from when the draft was saved.
        price_source: (line.manualUnitPrice && line.metadata?.price_source) || line.priceSource,
        discount_source: (line.manualDiscount && line.metadata?.discount_source) || line.discountSource,
      },
    }),
  );

  const summary = calculateInvoiceSummary({
    lines: calculatedLines,
    invoiceDiscountType: values.invoiceDiscountType ?? null,
    invoiceDiscountValue: Number(values.invoiceDiscountValue ?? 0),
    fees: 0,
    paid: 0,
  });

  return {
    customer,
    calculatedLines,
    summary,
    snapshot: {
      customer: {
        id: customer.id,
        displayName: customer.display_name,
        legalName: customer.legal_name,
        email: customer.email,
        phone: customer.phone,
        taxNumber: customer.tax_number,
        billingAddress: customer.billing_address,
        preferredLocale: customer.preferred_locale,
      },
      tenant: {
        tenantId: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
      },
      branch: {
        id: branch.id,
        code: branch.code,
        name: branch.name,
      },
      paymentTerms: resolvedPaymentTerms
        ? {
            id: resolvedPaymentTerms.id,
            name: resolvedPaymentTerms.name,
            daysDue: Number(resolvedPaymentTerms.days_due),
          }
        : null,
      labels: {
        document_title:
          resolvedLocale === "de" ? "Rechnung" : resolvedLocale === "fr" ? "Facture" : "Invoice",
        issue_date:
          resolvedLocale === "de" ? "Rechnungsdatum" : resolvedLocale === "fr" ? "Date d'emission" : "Issue Date",
        due_date:
          resolvedLocale === "de" ? "Faelligkeitsdatum" : resolvedLocale === "fr" ? "Date d'echeance" : "Due Date",
      },
      locale: resolvedLocale,
      locale_code: resolvedLocale,
      templateVersion: workflowSettings?.issued_template_version ?? "v1",
      issueDate: values.issueDate,
      dueDate: resolvedDueDate,
      referenceNumber: values.referenceNumber ?? null,
      customerNote: values.customerNote ?? null,
      internalNote: values.internalNote ?? null,
      lines: normalizedLines.map((line, index) => ({
        sortOrder: index,
        lineNo: index + 1,
        lineType: line.lineType,
        itemId: line.itemId,
        sku: line.item?.sku ?? null,
        description: line.description,
        quantity: Number(line.quantity),
        unitSnapshot: line.unitSnapshot,
        unitPrice: round(Number(line.unitPrice)),
        discountType: line.discountType,
        discountValue: round(Number(line.discountValue)),
        taxProfileId: line.taxProfileId,
        taxName: line.tax.name,
        taxRate: line.taxRate,
        taxMode: line.taxMode,
        itemName: line.item ? line.item.name_translations : null,
        trackInventory: Boolean(line.item?.track_inventory),
        allowNegativeStock: Boolean(line.item?.allow_negative_stock),
        sourceInventoryLocationId: line.sourceInventoryLocationId ?? null,
        metadata: {
          ...(line.metadata ?? {}),
          price_source: line.priceSource,
          discount_source: line.discountSource,
        },
      })),
      totals: summary,
      tax_summary: normalizedLines.map((line, index) => ({
        lineNo: index + 1,
        taxRate: line.taxRate,
        taxName: line.tax.name,
        taxAmount: calculatedLines[index]?.lineTaxAmount ?? 0,
      })),
      settings: {
        postStockOnIssue: workflowSettings?.post_stock_on_issue ?? true,
        tenantDefaultLocale: tenant.default_locale,
        tenantDefaultPaymentTermsId: tenant.default_payment_terms_id,
      },
    },
    resolvedDueDate,
    resolvedPaymentTermsId,
    resolvedLocale,
  };
}

export async function issueInvoiceServerSide(params: {
  tenantId: string;
  invoiceId: string;
  actorId: string;
  locale: Locale;
}) {
  await assertInvoiceMutationAccess(params.tenantId, params.actorId);
  const admin = createSupabaseAdminClient();

  const { data: invoice, error: invoiceError } = await admin
    .from("invoices")
    .select("id, tenant_id, branch_id, customer_id, payment_terms_id, status, issue_date, due_date, document_locale, reference_number, customer_note, internal_note, fee_amount, paid_amount, total_amount, currency_code, invoice_discount_type, invoice_discount_value")
    .eq("tenant_id", params.tenantId)
    .eq("id", params.invoiceId)
    .maybeSingle();
  if (invoiceError || !invoice) throw invoiceError ?? new Error("invoice-not-found");
  if (invoice.status !== "draft") throw new Error("invoice-already-issued");

  const { data: usage, error: usageError } = await admin
    .from("subscription_usage_counters")
    .select("invoices_issued")
    .eq("tenant_id", params.tenantId)
    .eq("usage_month", invoice.issue_date.slice(0, 7) + "-01")
    .maybeSingle();
  if (usageError) throw usageError;

  const { data: subscription, error: subscriptionError } = await admin
    .from("tenant_subscriptions")
    .select("monthly_invoice_quota, status")
    .eq("tenant_id", params.tenantId)
    .maybeSingle();
  if (subscriptionError || !subscription) throw subscriptionError ?? new Error("subscription-not-found");
  if (subscription.status !== "active") throw new Error("subscription-inactive");
  if ((usage?.invoices_issued ?? 0) >= subscription.monthly_invoice_quota) throw new Error("invoice-quota-exceeded");

  const { data: lines, error: lineError } = await admin
    .from("invoice_lines")
    .select("item_id, line_type, description, quantity, unit_snapshot, unit_price, discount_type, discount_value, tax_profile_id, source_inventory_location_id, metadata")
    .eq("tenant_id", params.tenantId)
    .eq("invoice_id", params.invoiceId)
    .order("sort_order");
  if (lineError) throw lineError;

  const payload = await buildInvoiceDraftPayload(params.tenantId, {
    branchId: invoice.branch_id,
    customerId: invoice.customer_id,
    issueDate: invoice.issue_date,
    dueDate: invoice.due_date,
    paymentTermsId: invoice.payment_terms_id,
    locale: invoice.document_locale as Locale,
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
      // Issue exactly what the manager saw and saved, not prices recalculated from today's price lists.
      manualUnitPrice: true,
      discountType: line.discount_type,
      discountValue: Number(line.discount_value),
      manualDiscount: true,
      taxProfileId: line.tax_profile_id,
      sourceInventoryLocationId: line.source_inventory_location_id,
      metadata: (line.metadata as Record<string, unknown> | null) ?? undefined,
    })),
  });

  const issueAmounts = buildInvoiceIssueAmounts({
    summary: payload.summary,
    existingFees: invoice.fee_amount,
    paidAmount: invoice.paid_amount,
  });
  const inventoryMovements = buildInvoiceInventoryMovements({
    postInventory: Boolean(payload.snapshot.settings?.postStockOnIssue),
    lines: payload.snapshot.lines,
  });

  const { error: finalizeError } = await admin.rpc("finalize_invoice_issue", {
    p_invoice_id: params.invoiceId,
    p_actor_id: params.actorId,
    p_sequence_key: "invoice",
    p_snapshot: payload.snapshot,
    p_line_snapshots: payload.snapshot.lines.map((line, index) => ({
      ...line,
      lineSubtotal: payload.calculatedLines[index]?.lineSubtotal ?? 0,
      lineDiscountAmount: payload.calculatedLines[index]?.lineDiscountAmount ?? 0,
      lineTaxAmount: payload.calculatedLines[index]?.lineTaxAmount ?? 0,
      lineTotal: payload.calculatedLines[index]?.lineTotal ?? 0,
    })),
    p_subtotal: payload.summary.subtotal,
    p_discount: payload.summary.discount,
    p_tax: payload.summary.tax,
    p_fees: issueAmounts.fees,
    p_total: issueAmounts.total,
    p_balance: issueAmounts.balance,
    p_usage_month: invoice.issue_date.slice(0, 7) + "-01",
    p_inventory_movements: inventoryMovements,
  });
  if (finalizeError) throw finalizeError;

  revalidatePath(buildLocalePath(params.locale, "/sales/invoices"));
  revalidatePath(buildLocalePath(params.locale, `/sales/invoices/${params.invoiceId}`));
}
