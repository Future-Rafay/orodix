"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { onboardingSchema, type OnboardingValues } from "@/features/tenant/schemas";
import { createTenantWorkspaceForCurrentUser } from "@/features/tenant/server/onboarding";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";

type OnboardingActionState = {
  status: string;
  message: string;
};

export async function completeOnboardingAction(params: {
  locale: Locale;
  values: OnboardingValues;
}): Promise<OnboardingActionState | void> {
  const parsed = onboardingSchema.safeParse(params.values);

  if (!parsed.success) {
    return { status: "error", message: "validation" };
  }

  try {
    await createTenantWorkspaceForCurrentUser(parsed.data);
  } catch (error) {
    if (error instanceof Error) {
      return { status: "error", message: error.message };
    }

    return { status: "error", message: "onboarding-failed" };
  }

  revalidatePath(buildLocalePath(params.locale, "/dashboard"));
  redirect(buildLocalePath(params.locale, "/dashboard"));
}
