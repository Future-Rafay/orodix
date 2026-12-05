import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { LoginForm } from "@/features/auth/components/login-form";
import { buildLocalePath } from "@/lib/auth/paths";
import { getServerAuthSession } from "@/lib/auth/session";
import { AuthHeading } from "@/features/auth/components/auth-heading";
import { isLocale } from "@/lib/i18n";

type LoginPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ redirect?: string }>;
};

export default async function LoginPage({ params, searchParams }: LoginPageProps) {
  const locale = (await params)?.locale ?? "en";
  const redirectTo = (await searchParams)?.redirect;
  const activeLocale = isLocale(locale) ? locale : "en";

  if (isLocale(locale)) {
    setRequestLocale(locale);
  }

  const authState = await getServerAuthSession();

  if (authState.isAuthenticated) {
    redirect(buildLocalePath(activeLocale, authState.hasTenantMembership ? "/dashboard" : "/onboarding"));
  }

  const t = await getTranslations("Auth.login");

  return (
    <div className="w-full max-w-md space-y-6">
      <AuthHeading eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <LoginForm redirectTo={redirectTo} />
    </div>
  );
}
