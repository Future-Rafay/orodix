import type { InvoiceSummary } from "@/features/invoices/types";

export type InvoiceIssueLineSnapshot = {
  itemId: string | null;
  description: string;
  quantity: number;
  unitSnapshot: string;
  trackInventory?: boolean;
  sourceInventoryLocationId?: string | null;
};

export type InvoiceIssueInventoryMovement = {
  item_id: string;
  location_id: string | null;
  quantity_delta: string;
  unit_snapshot: string;
  metadata: {
    channel: "invoice";
    description: string;
  };
};

function roundMoney(value: number) {
  return Number(value.toFixed(2));
}

export function buildInvoiceIssueAmounts(params: {
  summary: InvoiceSummary;
  existingFees?: number | string | null;
  paidAmount?: number | string | null;
}) {
  const fees = roundMoney(Number(params.existingFees ?? 0));
  const paid = roundMoney(Number(params.paidAmount ?? 0));
  const total = roundMoney(params.summary.total + fees);

  return {
    fees,
    total,
    balance: roundMoney(Math.max(total - paid, 0)),
  };
}

export function buildInvoiceInventoryMovements(params: {
  postInventory: boolean;
  lines: InvoiceIssueLineSnapshot[];
}): InvoiceIssueInventoryMovement[] {
  if (!params.postInventory) {
    return [];
  }

  return params.lines
    .filter((line) => line.itemId && line.trackInventory)
    .map((line) => ({
      item_id: line.itemId!,
      location_id: line.sourceInventoryLocationId ?? null,
      quantity_delta: String(-Math.abs(Number(line.quantity))),
      unit_snapshot: line.unitSnapshot,
      metadata: {
        channel: "invoice",
        description: line.description,
      },
    }));
}
