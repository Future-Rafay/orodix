"use server";

import { revalidatePath } from "next/cache";
import type { Route } from "next";
import { redirect } from "next/navigation";

import {
  forgotPasswordSchema,
  registerSchema,
  resetPasswordSchema,
  signInSchema,
  type ForgotPasswordValues,
  type RegisterValues,
  type ResetPasswordValues,
  type SignInValues,
} from "@/features/auth/schemas";
import { loadCurrentUserMembership } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { getPublicEnv } from "@/lib/env";
import type { Locale } from "@/lib/i18n";
import { isMissingAuthSessionError } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AuthActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

function getReturnPath(locale: Locale, redirectTo?: string) {
  if (redirectTo?.startsWith(`/${locale}/`)) {
    return redirectTo as Route;
  }

  return buildLocalePath(locale, "/dashboard");
}

function normalizeAuthErrorMessage(message: string) {
  const normalized = message.toLowerCase();

  if (normalized.includes("invalid login credentials")) {
    return "invalid-credentials";
  }

  if (normalized.includes("email not confirmed")) {
    return "email-not-confirmed";
  }

  if (normalized.includes("user already registered")) {
    return "email-in-use";
  }

  return message;
}

async function getPostAuthPath(locale: Locale, redirectTo?: string) {
  // An invite link must survive sign-in even for users who have no workspace yet.
  if (redirectTo?.startsWith(`/${locale}/invite/`)) {
    return redirectTo as Route;
  }

  const membership = await loadCurrentUserMembership();

  if (!membership?.tenant_id) {
    return buildLocalePath(locale, "/onboarding");
  }

  return getReturnPath(locale, redirectTo);
}

export async function signInWithPasswordAction(params: {
  locale: Locale;
  redirectTo?: string;
  values: SignInValues;
}): Promise<AuthActionState> {
  const parsed = signInSchema.safeParse(params.values);

  if (!parsed.success) {
    return { status: "error", message: "validation" };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return { status: "error", message: normalizeAuthErrorMessage(error.message) };
  }

  revalidatePath(buildLocalePath(params.locale, "/dashboard"));
  redirect(await getPostAuthPath(params.locale, params.redirectTo));
}

export async function logoutAction() {
  const supabase = await createSupabaseServerClient();
  let userLocale: Locale | null = null;

  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error && !isMissingAuthSessionError(error)) {
      throw error;
    }

    userLocale =
      typeof user?.user_metadata?.preferred_locale === "string" &&
      ["en", "de", "fr"].includes(user.user_metadata.preferred_locale)
        ? (user.user_metadata.preferred_locale as Locale)
        : null;
  } catch (error) {
    if (!isMissingAuthSessionError(error)) {
      throw error;
    }
  }

  const preferredLocale = userLocale ?? "en";

  await supabase.auth.signOut();

  revalidatePath(buildLocalePath(preferredLocale, "/"));
  revalidatePath(buildLocalePath(preferredLocale, "/dashboard"));
  revalidatePath(buildLocalePath(preferredLocale, "/login"));
  redirect(buildLocalePath(preferredLocale, "/"));
}

export async function registerWithPasswordAction(params: {
  locale: Locale;
  values: RegisterValues;
}): Promise<AuthActionState> {
  const parsed = registerSchema.safeParse(params.values);

  if (!parsed.success) {
    return { status: "error", message: "validation" };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        company_name: parsed.data.companyName,
        preferred_locale: params.locale,
      },
      emailRedirectTo: `${getPublicEnv().APP_BASE_URL}${buildLocalePath(params.locale, "/auth/callback")}`,
    },
  });

  if (error) {
    return { status: "error", message: normalizeAuthErrorMessage(error.message) };
  }

  if (!data.user?.id) {
    return { status: "error", message: "missing-user" };
  }

  if (!data.session) {
    return { status: "success", message: "confirmation-required" };
  }

  redirect(buildLocalePath(params.locale, "/onboarding"));
}

export async function forgotPasswordAction(params: {
  locale: Locale;
  values: ForgotPasswordValues;
}): Promise<AuthActionState> {
  const parsed = forgotPasswordSchema.safeParse(params.values);

  if (!parsed.success) {
    return { status: "error", message: "validation" };
  }

  const supabase = await createSupabaseServerClient();
  const env = getPublicEnv();
  const redirectTo = `${env.APP_BASE_URL}/${params.locale}/auth/callback?next=/${params.locale}/reset-password`;

  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo,
  });

  if (error) {
    return { status: "error", message: normalizeAuthErrorMessage(error.message) };
  }

  return { status: "success", message: "recovery-sent" };
}

export async function resetPasswordAction(params: {
  locale: Locale;
  values: ResetPasswordValues;
}): Promise<AuthActionState> {
  const parsed = resetPasswordSchema.safeParse(params.values);

  if (!parsed.success) {
    return { status: "error", message: "validation" };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { status: "error", message: normalizeAuthErrorMessage(error.message) };
  }

  revalidatePath(buildLocalePath(params.locale, "/dashboard"));
  redirect(await getPostAuthPath(params.locale));
}
