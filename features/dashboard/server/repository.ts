import "server-only";

import { countLowStock, summarizeInvoices, type DashboardInvoiceRow } from "@/features/dashboard/server/summary";
import { getStockOnHand } from "@/features/inventory/server/repository";
import type { InvoiceStatus } from "@/features/invoices/types";
import { todayIn } from "@/lib/dates";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type RecentInvoice = {
  id: string;
  documentNumber: string | null;
  customerName: string | null;
  status: InvoiceStatus;
  totalAmount: number;
  balanceAmount: number;
  dueDate: string;
  createdAt: string;
};

export async function getDashboardSummary(tenantId: string) {
  const supabase = await createSupabaseServerClient();
  const monthStart = todayIn().slice(0, 8) + "01";

  // shortcut: pulls every invoice's 4 summary columns and sums in Node; move to a SQL aggregate RPC once a tenant has tens of thousands of invoices.
  const [tenant, invoices, payments, recent, stock] = await Promise.all([
    supabase.from("tenants").select("default_currency").eq("id", tenantId).maybeSingle(),
    supabase.from("invoices").select("status, total_amount, balance_amount, due_date").eq("tenant_id", tenantId),
    supabase.from("invoice_payments").select("amount").eq("tenant_id", tenantId).gte("payment_date", monthStart),
    supabase
      .from("invoices")
      .select("id, document_number, status, total_amount, balance_amount, due_date, created_at, customer:customers(display_name)")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(5),
    getStockOnHand({ tenantId }),
  ]);

  for (const result of [tenant, invoices, payments, recent]) {
    if (result.error) throw result.error;
  }

  const recentInvoices: RecentInvoice[] = (recent.data ?? []).map((row) => {
    const customer = Array.isArray(row.customer) ? row.customer[0] : row.customer;
    return {
      id: row.id,
      documentNumber: row.document_number,
      customerName: (customer as { display_name?: string } | null)?.display_name ?? null,
      status: row.status as InvoiceStatus,
      totalAmount: Number(row.total_amount) || 0,
      balanceAmount: Number(row.balance_amount) || 0,
      dueDate: row.due_date,
      createdAt: row.created_at,
    };
  });

  return {
    currency: tenant.data?.default_currency || "CHF",
    pipeline: summarizeInvoices((invoices.data ?? []) as DashboardInvoiceRow[]),
    paymentsThisMonth: (payments.data ?? []).reduce((sum, row) => sum + (Number(row.amount) || 0), 0),
    lowStockCount: countLowStock(stock),
    recentInvoices,
  };
}
