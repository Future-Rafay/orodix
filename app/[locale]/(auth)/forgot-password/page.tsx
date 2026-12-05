import { getTranslations, setRequestLocale } from "next-intl/server";

import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";
import { AuthHeading } from "@/features/auth/components/auth-heading";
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
      <AuthHeading eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <ForgotPasswordForm />
    </div>
  );
}
