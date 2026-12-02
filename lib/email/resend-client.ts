import "server-only";

import { getResendEnv } from "@/lib/env";

type ResendAttachment = {
  filename: string;
  content: string;
};

export type SendEmailParams = {
  from: string;
  to: string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string[];
  attachments?: ResendAttachment[];
  headers?: Record<string, string>;
};

export async function sendResendEmail(params: SendEmailParams) {
  const env = getResendEnv();

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: params.from,
      to: params.to,
      subject: params.subject,
      html: params.html,
      text: params.text,
      reply_to: params.replyTo ?? [],
      attachments: params.attachments ?? [],
      headers: params.headers ?? {},
    }),
  });

  const payload = (await response.json()) as { id?: string; message?: string };

  if (!response.ok || !payload.id) {
    throw new Error(payload.message || "resend-send-failed");
  }

  return {
    id: payload.id,
  };
}

export type BatchEmailMessage = {
  from: string;
  to: string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string[];
  headers?: Record<string, string>;
};

// Resend batch: max 100 messages, atomic (one invalid message fails the call), ids returned in request order.
export async function sendResendBatch(messages: BatchEmailMessage[], idempotencyKey: string) {
  const env = getResendEnv();

  const response = await fetch("https://api.resend.com/emails/batch", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify(
      messages.map((message) => ({
        from: message.from,
        to: message.to,
        subject: message.subject,
        html: message.html,
        text: message.text,
        reply_to: message.replyTo ?? [],
        headers: message.headers ?? {},
      })),
    ),
  });

  const payload = (await response.json()) as { data?: Array<{ id: string }>; message?: string };

  if (!response.ok || !payload.data) {
    throw new Error(payload.message || "resend-batch-failed");
  }

  return payload.data.map((entry) => entry.id);
}
