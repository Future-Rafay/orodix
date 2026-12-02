"use client";

import { useMemo, useState, useTransition } from "react";

import { updateTenantBusinessBehaviorAction } from "@/features/business-behaviors/actions";
import type { TenantBusinessBehaviorRecord } from "@/features/business-behaviors/server";
import type { BusinessBehaviorModule } from "@/features/business-behaviors/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  const [message, setMessage] = useState<string | null>(null);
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
      setMessage(
        result.status === "success"
          ? "Behavior settings updated."
          : result.message,
      );
    });
  }

  return (
    <div className="space-y-4">
      {message ? (
        <div className="rounded-lg border border-[var(--border)] bg-white px-4 py-3 text-sm">
          {message}
        </div>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2">
        {modules.map((module) => {
          const setting = settingsByKey.get(module.key);
          const isEnabled = enabledByKey[module.key] ?? setting?.is_enabled ?? false;

          return (
            <Card key={module.key} className="border-white/70 bg-white/88">
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle>{getLabel(module.labels, locale)}</CardTitle>
                    <CardDescription>
                      {getLabel(module.descriptions, locale)}
                    </CardDescription>
                  </div>
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <Checkbox
                      checked={isEnabled}
                      disabled={isPending}
                      onChange={(event) =>
                        updateBehavior(module.key, event.target.checked)
                      }
                    />
                    Enabled
                  </label>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="text-xs font-medium uppercase text-[var(--muted-foreground)]">
                    Item fields
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(module.itemBehaviorFields ?? []).map((field) => (
                      <span
                        key={field.key}
                        className="rounded-md border border-[var(--border)] bg-[var(--muted)] px-2.5 py-1 text-xs"
                      >
                        {getLabel(field.label, locale)}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-dashed border-[var(--border)] bg-[var(--muted)] px-3 py-2 text-sm text-[var(--muted-foreground)]">
                  Config placeholder: schema registered, editable controls will
                  be added in later phases.
                </div>
                <Button
                  type="button"
                  variant={isEnabled ? "outline" : "secondary"}
                  disabled={isPending}
                  onClick={() => updateBehavior(module.key, !isEnabled)}
                >
                  {isEnabled ? "Disable Module" : "Enable Module"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
