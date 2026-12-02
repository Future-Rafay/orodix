import { redirect } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";

import { buildLocalePath } from "@/lib/auth/paths";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Locale } from "@/lib/i18n";

function getUserDisplayName(user: User | null) {
  if (!user) {
    return null;
  }

  const fullName = user.user_metadata.full_name ?? user.user_metadata.name;

  if (typeof fullName === "string" && fullName.trim()) {
    return fullName.trim();
  }

  return user.email ?? null;
}

export type AuthSessionState = {
  user: User | null;
  membershipTenantId: string | null;
  isAuthenticated: boolean;
  hasTenantMembership: boolean;
  userDisplayName: string | null;
};

type SupabaseAuthLikeError = {
  __isAuthError?: boolean;
  message?: string;
  status?: number;
};

function isMissingAuthSessionError(error: unknown) {
  const authError = error as SupabaseAuthLikeError | null;
  const message = typeof authError?.message === "string" ? authError.message.toLowerCase() : "";

  return Boolean(
    authError?.__isAuthError &&
      (message.includes("auth session missing") || authError?.status === 400),
  );
}

export async function loadAuthStateFromSupabase(supabase: SupabaseClient): Promise<AuthSessionState> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    if (isMissingAuthSessionError(error)) {
      return {
        user: null,
        membershipTenantId: null,
        isAuthenticated: false,
        hasTenantMembership: false,
        userDisplayName: null,
      };
    }

    throw error;
  }

  if (!user) {
    return {
      user: null,
      membershipTenantId: null,
      isAuthenticated: false,
      hasTenantMembership: false,
      userDisplayName: null,
    };
  }

  const { data: membership, error: membershipError } = await supabase
    .from("tenant_memberships")
    .select("tenant_id")
    .eq("is_active", true)
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (membershipError) {
    throw membershipError;
  }

  return {
    user,
    membershipTenantId: membership?.tenant_id ?? null,
    isAuthenticated: true,
    hasTenantMembership: Boolean(membership?.tenant_id),
    userDisplayName: getUserDisplayName(user),
  };
}

export async function getServerAuthSession() {
  const supabase = await createSupabaseServerClient();

  return loadAuthStateFromSupabase(supabase);
}

export { isMissingAuthSessionError };

export async function getCurrentUser() {
  const session = await getServerAuthSession();

  return session.user;
}

export async function requireAuthenticatedUser(locale: Locale) {
  const user = await getCurrentUser();

  if (!user) {
    redirect(buildLocalePath(locale, "/login"));
  }

  return user;
}
