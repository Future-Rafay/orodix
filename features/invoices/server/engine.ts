import { resolvePrice, type DiscountRule, type FixedPriceCandidate } from "@/features/pricing/resolver";
import type {
  DiscountType,
  InvoiceDraftInput,
  InvoiceLineInput,
  InvoiceStatus,
  InvoiceSummary,
  TaxMode,
} from "@/features/invoices/types";
import type { Locale } from "@/lib/i18n";
import { todayIn } from "@/lib/dates";

export type PricingPriorityInput = {
  manualUnitPrice?: boolean;
  draftUnitPrice: number;
  basePrice: number;
  fixedPrices?: FixedPriceCandidate[];
  discountRules?: DiscountRule[];
};

export type DiscountPriorityInput = {
  manualDiscount?: boolean;
  draftType: DiscountType;
  draftValue: number;
  automatic?: { type: DiscountType; value: number; source: "customer-item" | "customer" | "customer-group" } | null;
};

export type DueDateResolutionInput = {
  issueDate: string;
  explicitDueDate?: string | null;
  invoicePaymentTermsDays?: number | null;
  customerPaymentTermsDays?: number | null;
  tenantPaymentTermsDays?: number | null;
  allowBeforeIssueDate?: boolean;
};

export type InvoiceLineCalculationInput = InvoiceLineInput & {
  taxRate: number;
  taxMode?: TaxMode;
};

export type InvoiceCalculatedLine = InvoiceLineInput & {
  taxRate: number;
  taxMode: TaxMode;
  grossAmount: number;
  lineSubtotal: number;
  lineDiscountAmount: number;
  lineTaxAmount: number;
  lineTotal: number;
};

function roundMoney(value: number) {
  return Number(value.toFixed(2));
}

function addDays(dateValue: string, days: number) {
  const value = new Date(`${dateValue}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function resolveInvoiceDueDate(input: DueDateResolutionInput) {
  const resolved =
    input.explicitDueDate ||
    (typeof input.invoicePaymentTermsDays === "number" ? addDays(input.issueDate, input.invoicePaymentTermsDays) : null) ||
    (typeof input.customerPaymentTermsDays === "number" ? addDays(input.issueDate, input.customerPaymentTermsDays) : null) ||
    (typeof input.tenantPaymentTermsDays === "number" ? addDays(input.issueDate, input.tenantPaymentTermsDays) : null) ||
    input.issueDate;

  if (!input.allowBeforeIssueDate && resolved < input.issueDate) {
    return input.issueDate;
  }

  return resolved;
}

export function deriveInvoiceStatus(input: {
  currentStatus: InvoiceStatus;
  totalAmount: number;
  paidAmount: number;
  balanceAmount?: number;
  dueDate: string;
  today?: string;
}) {
  const today = input.today ?? todayIn();
  const balanceAmount = roundMoney(
    typeof input.balanceAmount === "number" ? input.balanceAmount : input.totalAmount - input.paidAmount,
  );

  if (["void", "canceled", "credited", "partially_credited"].includes(input.currentStatus)) {
    return input.currentStatus;
  }

  if (input.currentStatus === "draft") {
    return "draft";
  }

  if (balanceAmount <= 0 && input.totalAmount > 0) {
    return "paid";
  }

  if (input.paidAmount > 0 && balanceAmount > 0) {
    return input.dueDate < today ? "overdue" : "partially_paid";
  }

  if (balanceAmount > 0 && input.dueDate < today) {
    return "overdue";
  }

  if (input.currentStatus === "sent") {
    return "sent";
  }

  return "issued";
}

export function resolveLinePrice(input: PricingPriorityInput) {
  if (input.manualUnitPrice) {
    return {
      unitPrice: roundMoney(input.draftUnitPrice),
      priceSource: "manual_override" as const,
      pricing: null,
    };
  }

  const pricing = resolvePrice({
    basePrice: input.basePrice,
    fixedPrices: input.fixedPrices,
    discountRules: input.discountRules,
  });

  return {
    unitPrice: roundMoney(pricing.finalPrice),
    priceSource: pricing.source,
    pricing,
  };
}

export function resolveLineDiscount(input: DiscountPriorityInput) {
  if (input.manualDiscount) {
    return {
      discountType: input.draftType,
      discountValue: input.draftValue,
      discountSource: "manual_override" as const,
    };
  }

  if (!input.automatic) {
    return {
      discountType: input.draftType,
      discountValue: input.draftValue,
      discountSource: "none" as const,
    };
  }

  return {
    discountType: input.automatic.type,
    discountValue: input.automatic.value,
    discountSource: input.automatic.source,
  };
}

export function calculateInvoiceLine(input: InvoiceLineCalculationInput): InvoiceCalculatedLine {
  const grossAmount = roundMoney(input.quantity * input.unitPrice);
  const rawDiscount = input.discountType === "percent" ? grossAmount * (input.discountValue / 100) : input.discountValue;
  const lineDiscountAmount = roundMoney(Math.min(Math.max(rawDiscount, 0), grossAmount));
  const discountedAmount = roundMoney(grossAmount - lineDiscountAmount);
  const taxMode = input.taxMode ?? "exclusive";

  if (taxMode === "inclusive") {
    const divisor = 1 + input.taxRate / 100;
    const lineSubtotal = roundMoney(discountedAmount / divisor);
    const lineTaxAmount = roundMoney(discountedAmount - lineSubtotal);

    return {
      ...input,
      taxMode,
      grossAmount,
      lineSubtotal,
      lineDiscountAmount,
      lineTaxAmount,
      lineTotal: discountedAmount,
    };
  }

  const lineSubtotal = discountedAmount;
  const lineTaxAmount = roundMoney(lineSubtotal * (input.taxRate / 100));
  const lineTotal = roundMoney(lineSubtotal + lineTaxAmount);

  return {
    ...input,
    taxMode,
    grossAmount,
    lineSubtotal,
    lineDiscountAmount,
    lineTaxAmount,
    lineTotal,
  };
}

export function calculateInvoiceSummary(params: {
  lines: InvoiceCalculatedLine[];
  invoiceDiscountType?: DiscountType | null;
  invoiceDiscountValue?: number;
  fees?: number;
  paid?: number;
}) {
  const subtotal = roundMoney(params.lines.reduce((sum, line) => sum + line.lineSubtotal, 0));
  const lineDiscountTotal = roundMoney(params.lines.reduce((sum, line) => sum + line.lineDiscountAmount, 0));
  const invoiceDiscount =
    params.invoiceDiscountType && (params.invoiceDiscountValue ?? 0) > 0
      ? roundMoney(
          Math.min(
            params.invoiceDiscountType === "percent"
              ? subtotal * ((params.invoiceDiscountValue ?? 0) / 100)
              : params.invoiceDiscountValue ?? 0,
            subtotal,
          ),
        )
      : 0;

  const hasMixedTaxRates = new Set(params.lines.filter((line) => line.lineType !== "custom_text").map((line) => line.taxRate)).size > 1;
  // TODO(v4): proportional invoice-level discount allocation across mixed-tax invoices is not implemented yet.
  // Until then, invoice-level discount is applied at header level only and should be restricted by UI/policy.
  const tax = roundMoney(params.lines.reduce((sum, line) => sum + line.lineTaxAmount, 0));
  const fees = roundMoney(params.fees ?? 0);
  const total = roundMoney(subtotal - invoiceDiscount + tax + fees);
  const paid = roundMoney(params.paid ?? 0);
  const balance = roundMoney(Math.max(total - paid, 0));

  return {
    subtotal,
    lineDiscountTotal,
    invoiceDiscount,
    discount: roundMoney(lineDiscountTotal + invoiceDiscount),
    tax,
    fees,
    total,
    paid,
    balance,
    hasMixedTaxRates,
  } satisfies InvoiceSummary & { hasMixedTaxRates: boolean };
}

export function resolveReminderFee(params: {
  invoiceFeeOverride?: number | null;
  customerFeeOverride?: number | null;
  tenantFee?: number | null;
}) {
  return roundMoney(params.invoiceFeeOverride ?? params.customerFeeOverride ?? params.tenantFee ?? 0);
}

export function resolveReminderLocale(params: {
  snapshotLocaleCode?: Locale | null;
  documentLocale?: Locale | null;
  customerPreferredLocale?: Locale | null;
  tenantDefaultLocale: Locale;
}) {
  return params.snapshotLocaleCode ?? params.documentLocale ?? params.customerPreferredLocale ?? params.tenantDefaultLocale;
}

export type DuplicateInvoiceOptions = {
  copyNotes?: boolean;
  refreshPrices?: boolean;
  refreshTaxes?: boolean;
  refreshCustomerDefaults?: boolean;
  copyCustomLines?: boolean;
};

export function buildDuplicateDraftInput(params: {
  source: InvoiceDraftInput;
  options?: DuplicateInvoiceOptions;
  refreshed?: Partial<InvoiceDraftInput>;
}) {
  const options = params.options ?? {};
  const refreshed = params.refreshed ?? {};

  return {
    ...params.source,
    issueDate: refreshed.issueDate ?? params.source.issueDate,
    dueDate: options.refreshCustomerDefaults ? refreshed.dueDate : params.source.dueDate,
    paymentTermsId: options.refreshCustomerDefaults ? refreshed.paymentTermsId : params.source.paymentTermsId,
    locale: options.refreshCustomerDefaults ? refreshed.locale ?? params.source.locale : params.source.locale,
    referenceNumber: params.source.referenceNumber ?? "",
    customerNote: options.copyNotes === false ? "" : params.source.customerNote ?? "",
    internalNote: options.copyNotes === false ? "" : params.source.internalNote ?? "",
    lines: params.source.lines
      .filter((line) => options.copyCustomLines !== false || (line.lineType ?? "item") !== "custom_text")
      .map((line, index) => {
        const refreshedLine = refreshed.lines?.[index];
        return {
          ...line,
          taxProfileId: options.refreshTaxes ? refreshedLine?.taxProfileId ?? line.taxProfileId : line.taxProfileId,
          unitPrice: options.refreshPrices ? refreshedLine?.unitPrice ?? line.unitPrice : line.unitPrice,
          description: refreshedLine?.description ?? line.description,
        };
      }),
  } satisfies InvoiceDraftInput;
}
