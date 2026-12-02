import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { getReminderSettings } from "@/features/invoices/server/repository";
import { ReminderSettingsForm } from "@/features/reminders/components/reminder-settings-form";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type ReminderSettingsPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function ReminderSettingsPage({ params }: ReminderSettingsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Reminders.settings");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const settings = await getReminderSettings(currentTenant.id);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <ReminderSettingsForm tenantId={currentTenant.id} settings={settings} />
    </div>
  );
}
