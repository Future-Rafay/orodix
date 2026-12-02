import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { OnboardingForm } from "@/features/tenant/components/onboarding-form";
import { loadCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale } from "@/lib/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type OnboardingPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function OnboardingPage({ params }: OnboardingPageProps) {
  const locale = (await params)?.locale ?? "en";

  if (isLocale(locale)) {
    setRequestLocale(locale);
  }

  const context = await loadCurrentTenantContext();

  if (!context.currentUserId) {
    redirect(buildLocalePath(isLocale(locale) ? locale : "en", "/login"));
  }

  if (context.currentTenant) {
    redirect(buildLocalePath(isLocale(locale) ? locale : "en", "/dashboard"));
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const t = await getTranslations("Onboarding");
  const initialValues = {
    companyName: String(user?.user_metadata.company_name ?? ""),
    country: String(user?.user_metadata.country ?? ""),
    defaultCurrency: String(user?.user_metadata.default_currency ?? "CHF"),
    defaultLocale: isLocale(String(user?.user_metadata.preferred_locale ?? locale))
      ? (String(user?.user_metadata.preferred_locale ?? locale) as "en" | "de" | "fr")
      : (isLocale(locale) ? locale : "en"),
    branchName: "",
  };

  return (
    <div className="w-full max-w-xl space-y-6">
      <div className="space-y-2">
        <span className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
          {t("eyebrow")}
        </span>
        <h2 className="text-3xl font-semibold tracking-tight text-[var(--foreground)]">
          {t("title")}
        </h2>
        <p className="text-sm leading-6 text-[var(--muted-foreground)]">{t("description")}</p>
      </div>
      <OnboardingForm initialValues={initialValues} />
    </div>
  );
}
