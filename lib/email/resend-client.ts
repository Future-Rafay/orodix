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
