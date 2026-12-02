import { AppShell } from "@/components/layout/app-shell";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type DashboardLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function DashboardLayout({
  children,
  params,
}: DashboardLayoutProps) {
  const locale = (await params)?.locale ?? "en";
  const activeLocale = isLocale(locale) ? (locale as Locale) : "en";
  const tenantContext = await requireCurrentTenantContext(activeLocale);

  return (
    <AppShell locale={activeLocale} tenantContext={tenantContext}>
      {children}
    </AppShell>
  );
}
