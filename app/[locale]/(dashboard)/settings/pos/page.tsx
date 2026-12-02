import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getPosLaunchContext, getPosTerminalDeviceConfigs, getPosReceiptConfig } from "@/features/pos/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type PosSettingsPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function PosSettingsPage({ params }: PosSettingsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("POS.settings");
  const tenantContext = await requireCurrentTenantContext(locale);
  const launchContext = await getPosLaunchContext(tenantContext.currentTenant.id, tenantContext.currentUserId);
  const receiptConfig = await getPosReceiptConfig({ tenantId: tenantContext.currentTenant.id });

  const terminalConfigs = await Promise.all(
    launchContext.terminals.map(async (terminal) => ({
      terminal,
      devices: await getPosTerminalDeviceConfigs(tenantContext.currentTenant.id, terminal.id),
    })),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <Link href={buildLocalePath(locale, "/pos/layouts") as Route} className={buttonVariants()}>
            {t("openDesigner")}
          </Link>
        }
      />

      <div className="grid gap-5 xl:grid-cols-2">
        {terminalConfigs.map(({ terminal, devices }) => (
          <Card key={terminal.id} className="border-white/70 bg-white/88">
            <CardHeader>
              <CardTitle>{terminal.name}</CardTitle>
              <CardDescription>{terminal.code}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-2xl bg-[var(--muted)] p-4 text-sm">
                <div>{t("requireSession")}: {terminal.require_open_session ? t("yes") : t("no")}</div>
                <div>{t("defaultLocation")}: {terminal.defaultLocation?.name || t("unassigned")}</div>
              </div>
              <div className="space-y-3">
                {devices.length === 0 ? (
                  <p className="text-sm text-[var(--muted-foreground)]">{t("noDevices")}</p>
                ) : (
                  devices.map((device) => (
                    <div key={device.id} className="rounded-2xl border border-[var(--border)] p-4">
                      <div className="font-medium">{device.device_type}</div>
                      <pre className="mt-2 overflow-x-auto text-xs text-[var(--muted-foreground)]">
                        {JSON.stringify(device.config, null, 2)}
                      </pre>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("receiptConfig")}</CardTitle>
          <CardDescription>{t("receiptDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-2xl bg-[var(--muted)] p-4 text-xs">
            {JSON.stringify(receiptConfig?.config ?? { mode: "thermal_html", showTaxBreakdown: true }, null, 2)}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
