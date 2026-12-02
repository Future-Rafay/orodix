import { redirect } from "next/navigation";

import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type PosSettingsPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function PosSettingsPage({ params }: PosSettingsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;

  redirect(buildLocalePath(locale, "/pos/terminals"));
}
