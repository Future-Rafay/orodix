import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function updateInvoiceOutputTimestamps(params: {
  tenantId: string;
  invoiceId: string;
  lastEmailedAt?: string;
  lastPrintedAt?: string;
  sentAt?: string;
  emailRecipientSnapshot?: string;
  markIssuedAsSent?: boolean;
}) {
  const admin = createSupabaseAdminClient();
  const payload: Record<string, string> = {};

  if (params.lastEmailedAt) {
    payload.last_emailed_at = params.lastEmailedAt;
  }

  if (params.lastPrintedAt) {
    payload.last_printed_at = params.lastPrintedAt;
  }

  if (params.sentAt) {
    payload.sent_at = params.sentAt;
  }

  if (params.emailRecipientSnapshot) {
    payload.email_recipient_snapshot = params.emailRecipientSnapshot;
  }

  if (Object.keys(payload).length === 0) {
    return;
  }

  const { error } = await admin
    .from("invoices")
    .update(payload)
    .eq("tenant_id", params.tenantId)
    .eq("id", params.invoiceId);

  if (error) {
    throw error;
  }

  if (params.markIssuedAsSent) {
    const { error: statusError } = await admin
      .from("invoices")
      .update({ status: "sent" })
      .eq("tenant_id", params.tenantId)
      .eq("id", params.invoiceId)
      .eq("status", "issued");

    if (statusError) {
      throw statusError;
    }
  }
}

export async function logDocumentDelivery(params: {
  tenantId: string;
  documentId: string;
  channel: "email" | "print" | "download";
  status: "pending" | "sent" | "failed" | "printed" | "downloaded";
  recipient?: string | null;
  provider?: string | null;
  providerReference?: string | null;
  errorMessage?: string | null;
  localeCode?: string | null;
  metadata?: Record<string, unknown>;
  createdBy?: string | null;
}) {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("document_delivery_logs").insert({
    tenant_id: params.tenantId,
    sales_document_id: params.documentId,
    delivery_type: params.channel,
    recipient_email: params.recipient ?? null,
    locale_code: params.localeCode ?? null,
    document_type: "invoice",
    document_id: params.documentId,
    channel: params.channel,
    status: params.status,
    recipient: params.recipient ?? null,
    provider: params.provider ?? null,
    provider_reference: params.providerReference ?? null,
    error_message: params.errorMessage ?? null,
    metadata: params.metadata ?? {},
    created_by: params.createdBy ?? null,
  });

  if (error) {
    throw error;
  }
}
