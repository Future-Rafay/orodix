"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";

import { updateTenantBusinessBehaviorAction } from "@/features/business-behaviors/actions";
import type { TenantBusinessBehaviorRecord } from "@/features/business-behaviors/server";
import type { BusinessBehaviorModule } from "@/features/business-behaviors/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import type { Locale } from "@/lib/i18n";

type BusinessBehaviorSettingsProps = {
  tenantId: string;
  locale: Locale;
  modules: BusinessBehaviorModule[];
  settings: TenantBusinessBehaviorRecord[];
};

function getLabel(
  label: { en: string; de?: string; fr?: string },
  locale: Locale,
) {
  return label[locale] || label.en;
}

export function BusinessBehaviorSettings({
  tenantId,
  locale,
  modules,
  settings,
}: BusinessBehaviorSettingsProps) {
  const t = useTranslations("Settings.businessBehaviors");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [enabledByKey, setEnabledByKey] = useState(() =>
    Object.fromEntries(
      modules.map((module) => [
        module.key,
        settings.find((setting) => setting.behavior_key === module.key)
          ?.is_enabled ?? false,
      ]),
    ) as Record<string, boolean>,
  );
  const [isPending, startTransition] = useTransition();
  const settingsByKey = useMemo(
    () => new Map(settings.map((setting) => [setting.behavior_key, setting])),
    [settings],
  );

  function updateBehavior(behaviorKey: string, isEnabled: boolean) {
    setMessage(null);
    const previous = enabledByKey[behaviorKey] ?? false;
    setEnabledByKey((current) => ({ ...current, [behaviorKey]: isEnabled }));
    startTransition(async () => {
      const result = await updateTenantBusinessBehaviorAction({
        tenantId,
        behaviorKey,
        isEnabled,
        locale,
      });
      if (result.status !== "success") {
        setEnabledByKey((current) => ({ ...current, [behaviorKey]: previous }));
      }
      setMessage(result.status === "success" ? { ok: true, text: t("saved") } : { ok: false, text: result.message });
    });
  }

  return (
    <div className="space-y-4">
      {message ? (
        <p role="status" className={message.ok ? "rounded-md bg-success-soft px-4 py-3 text-sm text-success" : "rounded-md bg-danger-soft px-4 py-3 text-sm text-danger"}>
          {message.text}
        </p>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2">
        {modules.map((module) => {
          const setting = settingsByKey.get(module.key);
          const isEnabled = enabledByKey[module.key] ?? setting?.is_enabled ?? false;

          return (
            <Card key={module.key}>
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle>{getLabel(module.labels, locale)}</CardTitle>
                    <CardDescription>
                      {getLabel(module.descriptions, locale)}
                    </CardDescription>
                  </div>
                  <label className="flex shrink-0 items-center gap-2 text-sm font-medium">
                    <Checkbox
                      checked={isEnabled}
                      disabled={isPending}
                      onChange={(event) =>
                        updateBehavior(module.key, event.target.checked)
                      }
                    />
                    {t("enabled")}
                  </label>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("itemFields")}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(module.itemBehaviorFields ?? []).length > 0 ? (
                    (module.itemBehaviorFields ?? []).map((field) => <Badge key={field.key}>{getLabel(field.label, locale)}</Badge>)
                  ) : (
                    <span className="text-sm text-muted-foreground">{t("noItemFields")}</span>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
