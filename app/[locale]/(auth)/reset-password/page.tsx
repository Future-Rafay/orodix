import { getTranslations, setRequestLocale } from "next-intl/server";

import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { AuthHeading } from "@/features/auth/components/auth-heading";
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
      <AuthHeading eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <ResetPasswordForm />
    </div>
  );
}
