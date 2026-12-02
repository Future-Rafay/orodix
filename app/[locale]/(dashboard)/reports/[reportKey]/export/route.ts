import { NextResponse } from "next/server";

import { buildInvoiceCsv } from "@/features/invoices/server/output";
import {
  businessReportKeys,
  reportRouteAliases,
  type BusinessReportKey,
} from "@/features/reports/content";
import {
  getBusinessReport,
  parseBusinessReportFilters,
} from "@/features/reports/server/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isLocale } from "@/lib/i18n";

type RouteContext = {
  params: Promise<{ locale: string; reportKey: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  const { locale: localeParam, reportKey } = await context.params;
  const locale = isLocale(localeParam) ? localeParam : "en";
  const resolvedKey = reportRouteAliases[reportKey];

  if (
    !resolvedKey ||
    !businessReportKeys.includes(resolvedKey as BusinessReportKey)
  ) {
    return new NextResponse("Not found", { status: 404 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const tenantMembership = await supabase
    .from("tenant_memberships")
    .select("tenant_id")
    .eq("is_active", true)
    .eq("user_id", user.id)
    // Same choice as loadCurrentTenantContext, so the export matches the tenant shown on screen.
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (tenantMembership.error || !tenantMembership.data) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const filters = parseBusinessReportFilters({
    branch: searchParams.get("branch"),
    date: searchParams.get("date"),
    dateFrom: searchParams.get("dateFrom"),
    dateTo: searchParams.get("dateTo"),
    q: searchParams.get("q"),
    channel: searchParams.get("channel"),
    customer: searchParams.get("customer"),
    customerGroup: searchParams.get("customerGroup"),
    category: searchParams.get("category"),
    status: searchParams.get("status"),
    paymentMethod: searchParams.get("paymentMethod"),
    month: searchParams.get("month"),
    year: searchParams.get("year"),
    overdueOnly: searchParams.get("overdueOnly"),
  });
  const report = await getBusinessReport({
    tenantId: tenantMembership.data.tenant_id,
    locale,
    key: resolvedKey as BusinessReportKey,
    filters,
  });

  const csv = buildInvoiceCsv({
    columns: report.columns,
    rows: report.rows,
  });

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${reportKey}${searchParams.get("month") ? `-${searchParams.get("month")}` : ""}.csv"`,
    },
  });
}
