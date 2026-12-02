import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  APP_BASE_URL: z.url(),
});

const serverEnvSchema = publicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.email().optional(),
  EMAIL_FROM_NAME: z.string().min(1).optional(),
  EMAIL_REPLY_TO: z.email().optional(),
});

const resendEnvSchema = z.object({
  RESEND_API_KEY: z.string().min(1),
});

const invoiceEmailEnvSchema = z.object({
  RESEND_API_KEY: z.string().min(1),
  EMAIL_FROM: z.email(),
  EMAIL_FROM_NAME: z.string().min(1),
  EMAIL_REPLY_TO: z.email(),
});

export function getPublicEnv() {
  return publicEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    APP_BASE_URL: process.env.APP_BASE_URL,
  });
}

export function getServerEnv() {
  return serverEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    APP_BASE_URL: process.env.APP_BASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
    EMAIL_FROM_NAME: process.env.EMAIL_FROM_NAME,
    EMAIL_REPLY_TO: process.env.EMAIL_REPLY_TO,
  });
}

export function getResendEnv() {
  return resendEnvSchema.parse({
    RESEND_API_KEY: process.env.RESEND_API_KEY,
  });
}

const marketingEmailEnvSchema = z.object({
  RESEND_API_KEY: z.string().min(1),
  MARKETING_EMAIL_FROM: z.email(),
  EMAIL_REPLY_TO: z.email().optional(),
  APP_BASE_URL: z.url(),
});

// Marketing may use its own sending address (ideally a separate subdomain) so campaign complaints never hurt invoice delivery.
export function getMarketingEmailEnv() {
  return marketingEmailEnvSchema.parse({
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    MARKETING_EMAIL_FROM: process.env.MARKETING_EMAIL_FROM || process.env.EMAIL_FROM,
    EMAIL_REPLY_TO: process.env.EMAIL_REPLY_TO || undefined,
    APP_BASE_URL: process.env.APP_BASE_URL,
  });
}

// Signs unsubscribe links. Falls back to the server-only service role key so no extra setup is needed; the token only carries an HMAC of it.
export function getUnsubscribeSecret() {
  const secret = process.env.MARKETING_UNSUBSCRIBE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("missing-unsubscribe-secret");
  return secret;
}

export function getInvoiceEmailEnv() {
  return invoiceEmailEnvSchema.parse({
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
    EMAIL_FROM_NAME: process.env.EMAIL_FROM_NAME,
    EMAIL_REPLY_TO: process.env.EMAIL_REPLY_TO,
  });
}
