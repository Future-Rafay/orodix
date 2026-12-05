import { getTranslations, setRequestLocale } from "next-intl/server";

import { RegisterForm } from "@/features/auth/components/register-form";
import { AuthHeading } from "@/features/auth/components/auth-heading";
import { isLocale } from "@/lib/i18n";

type RegisterPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function RegisterPage({ params }: RegisterPageProps) {
  const locale = (await params)?.locale ?? "en";

  if (isLocale(locale)) {
    setRequestLocale(locale);
  }

  const t = await getTranslations("Auth.register");

  return (
    <div className="w-full max-w-md space-y-6">
      <AuthHeading eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <RegisterForm />
    </div>
  );
}
