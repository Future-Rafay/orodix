"use server";

import { revalidatePath } from "next/cache";

import { getInvoiceDeliveryContext, getInvoiceLines } from "@/features/invoices/server/repository";
import { deliverInvoiceByEmail } from "@/features/invoices/server/output";
import { logDocumentDelivery, updateInvoiceOutputTimestamps } from "@/features/invoices/server/output-repository";
import { assertInvoiceMutationAccess } from "@/features/invoices/server/service";
import { buildLocalePath } from "@/lib/auth/paths";
import { getInvoiceEmailEnv } from "@/lib/env";
import type { Locale } from "@/lib/i18n";
import { sendResendEmail } from "@/lib/resend";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type MutationResult = { status: "success" } | { status: "error"; message: string };

async function requireAuthenticatedActor() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("forbidden");
  }

  return user;
}

export async function sendInvoiceEmailAction(params: {
  locale: Locale;
  tenantId: string;
  invoiceId: string;
  recipientEmail?: string;
}) {
  try {
    const actor = await requireAuthenticatedActor();
    await assertInvoiceMutationAccess(params.tenantId, actor.id);
    const envResult = getInvoiceEmailEnv();

    const [invoice, lines] = await Promise.all([
      getInvoiceDeliveryContext(params.tenantId, params.invoiceId),
      getInvoiceLines(params.tenantId, params.invoiceId),
    ]);

    if (!invoice) {
      return { status: "error", message: "invoice-not-found" } satisfies MutationResult;
    }

    if (invoice.status === "draft") {
      return { status: "error", message: "issue-failed" } satisfies MutationResult;
    }

    await deliverInvoiceByEmail(
      {
        logDelivery: logDocumentDelivery,
        updateInvoiceOutputTimestamps,
        sendEmail: sendResendEmail,
      },
      {
        tenantId: params.tenantId,
        invoice,
        lines,
        actorId: actor.id,
        recipientEmail: params.recipientEmail,
        from: `${envResult.EMAIL_FROM_NAME} <${envResult.EMAIL_FROM}>`,
        replyTo: envResult.EMAIL_REPLY_TO,
      },
    );

    revalidatePath(buildLocalePath(params.locale, `/sales/invoices/${params.invoiceId}`));
    revalidatePath(buildLocalePath(params.locale, "/sales/invoices"));
    return { status: "success" } satisfies MutationResult;
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error && error.name === "ZodError"
          ? "missing-email-configuration"
          : error instanceof Error
            ? error.message
            : "email-send-failed",
    } satisfies MutationResult;
  }
}
