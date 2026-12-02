import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { BranchSummary } from "@/features/tenant/types";
import type { SubscriptionRecord, SubscriptionUsageRecord } from "@/features/invoices/types";

export async function getSubscriptionUsageDashboard(params: {
  tenantId: string;
  branchId?: string;
  usageMonth: string;
}) {
  const supabase = await createSupabaseServerClient();
  const [{ data: subscription, error: subscriptionError }, { data: usage, error: usageError }, { count: userCount, error: userError }, { count: itemCount, error: itemError }, { data: branches, error: branchError }, { data: issuedRows, error: issuedError }] =
    await Promise.all([
      supabase
        .from("tenant_subscriptions")
        .select("id, tenant_id, monthly_invoice_quota, status, current_period_start, created_at")
        .eq("tenant_id", params.tenantId)
        .maybeSingle(),
      supabase
        .from("subscription_usage_counters")
        .select("id, tenant_id, usage_month, invoices_issued, created_at, updated_at")
        .eq("tenant_id", params.tenantId)
        .eq("usage_month", params.usageMonth)
        .maybeSingle(),
      supabase.from("tenant_memberships").select("*", { count: "exact", head: true }).eq("tenant_id", params.tenantId),
      supabase.from("catalog_items").select("*", { count: "exact", head: true }).eq("tenant_id", params.tenantId),
      supabase.from("branches").select("id, code, name, is_default").eq("tenant_id", params.tenantId).order("name"),
      supabase
        .from("invoices")
        .select("branch_id, total_amount, paid_amount, balance_amount")
        .eq("tenant_id", params.tenantId)
        .neq("status", "draft")
        .gte("issue_date", params.usageMonth)
        .lt("issue_date", nextMonth(params.usageMonth))
        .match(params.branchId ? { branch_id: params.branchId } : {}),
    ]);

  if (subscriptionError) throw subscriptionError;
  if (usageError) throw usageError;
  if (userError) throw userError;
  if (itemError) throw itemError;
  if (branchError) throw branchError;
  if (issuedError) throw issuedError;

  const branchMap = new Map<string, { branch: BranchSummary; invoiceCount: number; total: number; paid: number; balance: number }>();
  for (const branch of branches ?? []) {
    branchMap.set(branch.id, {
      branch: {
        id: branch.id,
        code: branch.code,
        name: branch.name,
        isDefault: branch.is_default,
      },
      invoiceCount: 0,
      total: 0,
      paid: 0,
      balance: 0,
    });
  }

  for (const invoice of issuedRows ?? []) {
    const target = branchMap.get(invoice.branch_id);
    if (!target) continue;
    target.invoiceCount += 1;
    target.total += Number(invoice.total_amount ?? 0);
    target.paid += Number(invoice.paid_amount ?? 0);
    target.balance += Number(invoice.balance_amount ?? 0);
  }

  return {
    subscription: subscription as SubscriptionRecord | null,
    usage: usage as SubscriptionUsageRecord | null,
    userCount: userCount ?? 0,
    itemCount: itemCount ?? 0,
    branches: Array.from(branchMap.values()),
  };
}

function nextMonth(usageMonth: string) {
  const value = new Date(`${usageMonth}T00:00:00.000Z`);
  value.setUTCMonth(value.getUTCMonth() + 1);
  return value.toISOString().slice(0, 10);
}
