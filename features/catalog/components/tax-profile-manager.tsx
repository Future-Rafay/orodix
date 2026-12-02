"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";

import { FieldError } from "@/components/form/field-error";
import { StatusBadge } from "@/components/layout/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { saveTaxProfileAction, toggleTaxProfileActiveAction } from "@/features/catalog/actions/catalog-actions";
import { taxProfileSchema, type TaxProfileFormValues } from "@/features/catalog/schemas";
import type { TaxProfileRecord } from "@/features/catalog/types";
import type { ActionResult } from "@/features/_shared/types/action-result";
import type { Locale } from "@/lib/i18n";

type TaxProfileManagerProps = {
  tenantId: string;
  taxProfiles: TaxProfileRecord[];
};

export function TaxProfileManager({ tenantId, taxProfiles }: TaxProfileManagerProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Catalog.taxProfiles");
  const common = useTranslations("Catalog.common");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [actionResult, setActionResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const editing = taxProfiles.find((entry) => entry.id === editingId) ?? null;

  const form = useForm<TaxProfileFormValues>({
    resolver: zodResolver(taxProfileSchema),
    values: {
      code: editing?.code ?? "",
      name: editing?.name ?? "",
      ratePercent: editing?.rate_percent ?? 0,
      mode: editing?.mode ?? "exclusive",
      isDefault: editing?.is_default ?? false,
      isActive: editing?.is_active ?? true,
    },
  });
  const isActive = useWatch({ control: form.control, name: "isActive" });
  const isDefault = useWatch({ control: form.control, name: "isDefault" });

  function resetEditor() {
    setEditingId(null);
    setActionResult(null);
    form.reset({ code: "", name: "", ratePercent: 0, mode: "exclusive", isDefault: false, isActive: true });
  }

  function onSubmit(values: TaxProfileFormValues) {
    setActionResult(null);

    startTransition(async () => {
      const result = await saveTaxProfileAction({
        locale,
        tenantId,
        taxProfileId: editingId ?? undefined,
        values,
      });

      if (result && !result.ok) {
        setActionResult(result);
        return;
      }

      resetEditor();
    });
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1.3fr_0.9fr]">
      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("tableTitle")}</CardTitle>
          <CardDescription>{t("tableDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {taxProfiles.length ? (
            taxProfiles.map((profile) => (
              <div key={profile.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3">
                <div>
                  <div className="font-medium">{profile.name}</div>
                  <div className="text-sm text-[var(--muted-foreground)]">
                    {profile.code} · {t("rateLabel", { rate: profile.rate_percent })}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {profile.is_default ? <StatusBadge status="info" label={t("states.default")} /> : null}
                  <StatusBadge
                    status={profile.is_active ? "active" : "warning"}
                    label={profile.is_active ? t("states.active") : t("states.inactive")}
                  />
                  <Button type="button" variant="ghost" onClick={() => setEditingId(profile.id)}>
                    {t("actions.edit")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      startTransition(async () => {
                        const result = await toggleTaxProfileActiveAction({
                          locale,
                          tenantId,
                          taxProfileId: profile.id,
                          isActive: !profile.is_active,
                        });
                          if (result && !result.ok) {
                            setActionResult(result);
                          }
                      })
                    }
                  >
                    {profile.is_active ? t("actions.deactivate") : t("actions.activate")}
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <div className="rounded-2xl border border-dashed bg-[var(--muted)] p-6 text-sm text-[var(--muted-foreground)]">
              {t("empty")}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{editing ? t("editor.editTitle") : t("editor.createTitle")}</CardTitle>
          <CardDescription>{editing ? t("editor.editDescription") : t("editor.createDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)} noValidate>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="tax-profile-code">{t("fields.code")}</label>
              <Input id="tax-profile-code" {...form.register("code")} />
              <FieldError message={form.formState.errors.code?.message} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="tax-profile-name">{t("fields.name")}</label>
              <Input id="tax-profile-name" {...form.register("name")} />
              <FieldError message={form.formState.errors.name?.message} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="tax-profile-rate">{t("fields.ratePercent")}</label>
              <Input id="tax-profile-rate" type="number" step="0.01" {...form.register("ratePercent")} />
              <FieldError message={form.formState.errors.ratePercent?.message} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="tax-profile-mode">{t("fields.mode")}</label>
              <select
                id="tax-profile-mode"
                className="flex h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm outline-none transition-shadow focus-visible:ring-4 focus-visible:ring-[var(--ring)]"
                {...form.register("mode")}
              >
                <option value="exclusive">{t("modes.exclusive")}</option>
                <option value="inclusive">{t("modes.inclusive")}</option>
              </select>
            </div>
            <label className="flex items-center gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3 text-sm">
              <Checkbox checked={isDefault} onChange={(event) => form.setValue("isDefault", event.target.checked, { shouldDirty: true })} />
              {t("fields.isDefault")}
            </label>
            <label className="flex items-center gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3 text-sm">
              <Checkbox checked={isActive} onChange={(event) => form.setValue("isActive", event.target.checked, { shouldDirty: true })} />
              {t("fields.isActive")}
            </label>
            {actionResult && !actionResult.ok ? (
              <p className="rounded-2xl border border-[var(--danger-soft)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">
                {actionResult.code === "validation" ? common("messages.validation") : actionResult.error}
                {process.env.NODE_ENV === "development" ? (
                  <span className="mt-2 block whitespace-pre-wrap text-xs text-slate-800">{JSON.stringify(actionResult, null, 2)}</span>
                ) : null}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={isPending}>
                {isPending ? t("actions.saving") : editing ? t("actions.saveChanges") : t("actions.create")}
              </Button>
              {editing ? (
                <Button type="button" variant="secondary" onClick={resetEditor}>
                  {t("actions.cancel")}
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
