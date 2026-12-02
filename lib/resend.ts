import "server-only";

export { sendResendBatch, sendResendEmail } from "@/lib/email/resend-client";
export type { BatchEmailMessage, SendEmailParams } from "@/lib/email/resend-client";
