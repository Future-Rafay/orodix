import { getTranslations, setRequestLocale } from "next-intl/server";

import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";
import { isLocale } from "@/lib/i18n";

type ForgotPasswordPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function ForgotPasswordPage({ params }: ForgotPasswordPageProps) {
  const locale = (await params)?.locale ?? "en";

  if (isLocale(locale)) {
    setRequestLocale(locale);
  }

  const t = await getTranslations("Auth.forgotPassword");

  return (
    <div className="w-full max-w-md space-y-6">
      <div className="space-y-2">
        <span className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
          {t("eyebrow")}
        </span>
        <h2 className="text-3xl font-semibold tracking-tight text-[var(--foreground)]">
          {t("title")}
        </h2>
        <p className="text-sm leading-6 text-[var(--muted-foreground)]">
          {t("description")}
        </p>
      </div>
      <ForgotPasswordForm />
    </div>
  );
}
