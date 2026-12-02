import { isInvoiceOverdue } from "@/features/invoices/server/rules";
import type { InvoiceStatus } from "@/features/invoices/types";

export type DashboardInvoiceRow = {
  status: InvoiceStatus;
  total_amount: number | string;
  balance_amount: number | string;
  due_date: string;
};

export type InvoicePipeline = {
  draftCount: number;
  draftTotal: number;
  openCount: number;
  awaitingCount: number;
  awaitingBalance: number;
  overdueCount: number;
  overdueBalance: number;
};

const closedStatuses: InvoiceStatus[] = ["draft", "paid", "void", "canceled", "credited"];

// Postgres numeric columns arrive as strings from supabase-js.
const toAmount = (value: number | string) => Number(value) || 0;

export function summarizeInvoices(rows: DashboardInvoiceRow[], today?: string): InvoicePipeline {
  const pipeline: InvoicePipeline = {
    draftCount: 0,
    draftTotal: 0,
    openCount: 0,
    awaitingCount: 0,
    awaitingBalance: 0,
    overdueCount: 0,
    overdueBalance: 0,
  };

  for (const row of rows) {
    if (row.status === "draft") {
      pipeline.draftCount += 1;
      pipeline.draftTotal += toAmount(row.total_amount);
      continue;
    }

    const balance = toAmount(row.balance_amount);
    if (closedStatuses.includes(row.status) || balance <= 0) continue;

    pipeline.openCount += 1;
    if (isInvoiceOverdue({ status: row.status, balanceAmount: balance, dueDate: row.due_date, today })) {
      pipeline.overdueCount += 1;
      pipeline.overdueBalance += balance;
    } else {
      pipeline.awaitingCount += 1;
      pipeline.awaitingBalance += balance;
    }
  }

  return pipeline;
}

export function countLowStock(rows: Array<{ reorder_level: number | string | null; quantity_on_hand: number | string }>) {
  return rows.filter((row) => row.reorder_level !== null && Number(row.quantity_on_hand) <= Number(row.reorder_level)).length;
}
