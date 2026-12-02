import { getTranslations, setRequestLocale } from "next-intl/server";

import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { isLocale } from "@/lib/i18n";

type ResetPasswordPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function ResetPasswordPage({ params }: ResetPasswordPageProps) {
  const locale = (await params)?.locale ?? "en";

  if (isLocale(locale)) {
    setRequestLocale(locale);
  }

  const t = await getTranslations("Auth.resetPassword");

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
      <ResetPasswordForm />
    </div>
  );
}
