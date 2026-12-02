import { NextResponse } from "next/server";

import { getInvoiceDeliveryContext, getInvoiceLines } from "@/features/invoices/server/repository";
import { buildInvoiceDocumentModel } from "@/features/invoices/server/document-rendering";
import { buildInvoicePdf, logInvoiceOutputEvent } from "@/features/invoices/server/output";
import { logDocumentDelivery, updateInvoiceOutputTimestamps } from "@/features/invoices/server/output-repository";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const { data: invoiceRow, error } = await supabase
    .from("invoices")
    .select("tenant_id")
    .eq("id", id)
    .maybeSingle();

  if (error || !invoiceRow) {
    return new NextResponse("Not found", { status: 404 });
  }

  const [invoice, lines] = await Promise.all([
    getInvoiceDeliveryContext(invoiceRow.tenant_id, id),
    getInvoiceLines(invoiceRow.tenant_id, id),
  ]);

  if (!invoice) {
    return new NextResponse("Not found", { status: 404 });
  }

  if (invoice.status === "draft") {
    return new NextResponse("Issued invoice required", { status: 409 });
  }

  await logInvoiceOutputEvent(
    {
      logDelivery: logDocumentDelivery,
      updateInvoiceOutputTimestamps,
    },
    {
      tenantId: invoiceRow.tenant_id,
      invoice,
      lines,
      actorId: user.id,
      channel: "download",
    },
  );

  const pdf = buildInvoicePdf({
    invoice,
    lines,
  });
  const model = buildInvoiceDocumentModel({
    invoice,
    lines,
  });

  return new NextResponse(pdf, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${model.filename}"`,
    },
  });
}
