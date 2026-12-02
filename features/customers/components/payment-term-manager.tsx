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
import { savePaymentTermAction, togglePaymentTermActiveAction } from "@/features/customers/actions/customer-actions";
import { paymentTermSchema, type PaymentTermFormValues } from "@/features/customers/schemas";
import type { PaymentTermRecord } from "@/features/customers/types";
import type { ActionResult } from "@/features/_shared/types/action-result";
import type { Locale } from "@/lib/i18n";

type PaymentTermManagerProps = {
  tenantId: string;
  paymentTerms: PaymentTermRecord[];
};

export function PaymentTermManager({ tenantId, paymentTerms }: PaymentTermManagerProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Customers.paymentTerms");
  const common = useTranslations("Customers.common");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [actionResult, setActionResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const editing = paymentTerms.find((entry) => entry.id === editingId) ?? null;

  const form = useForm<PaymentTermFormValues>({
    resolver: zodResolver(paymentTermSchema),
    values: {
      name: editing?.name ?? "",
      daysDue: editing?.days_due ?? 0,
      description: editing?.description ?? "",
      isDefault: editing?.is_default ?? false,
      isActive: editing?.is_active ?? true,
    },
  });
  const isActive = useWatch({ control: form.control, name: "isActive" });
  const isDefault = useWatch({ control: form.control, name: "isDefault" });

  function resetEditor() {
    setEditingId(null);
    setActionResult(null);
    form.reset({ name: "", daysDue: 0, description: "", isDefault: false, isActive: true });
  }

  function onSubmit(values: PaymentTermFormValues) {
    setActionResult(null);

    startTransition(async () => {
      const result = await savePaymentTermAction({
        locale,
        tenantId,
        paymentTermId: editingId ?? undefined,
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
          {paymentTerms.length ? (
            paymentTerms.map((term) => (
              <div key={term.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3">
                <div>
                  <div className="font-medium">{term.name}</div>
                  <div className="text-sm text-[var(--muted-foreground)]">
                    {t("daysDueLabel", { days: term.days_due })}
                    {term.description ? ` · ${term.description}` : ""}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {term.is_default ? <StatusBadge status="info" label={t("states.default")} /> : null}
                  <StatusBadge
                    status={term.is_active ? "active" : "warning"}
                    label={term.is_active ? t("states.active") : t("states.inactive")}
                  />
                  <Button type="button" variant="ghost" onClick={() => setEditingId(term.id)}>
                    {t("actions.edit")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      startTransition(async () => {
                        const result = await togglePaymentTermActiveAction({
                          locale,
                          tenantId,
                          paymentTermId: term.id,
                          isActive: !term.is_active,
                        });
                        if (result?.status === "error") {
                          setActionResult({ ok: false, error: result.message, code: result.message });
                        }
                      })
                    }
                  >
                    {term.is_active ? t("actions.deactivate") : t("actions.activate")}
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
              <label className="text-sm font-medium" htmlFor="payment-term-name">{t("fields.name")}</label>
              <Input id="payment-term-name" {...form.register("name")} />
              <FieldError message={form.formState.errors.name?.message} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="payment-term-days">{t("fields.daysDue")}</label>
              <Input id="payment-term-days" type="number" step="1" {...form.register("daysDue")} />
              <FieldError message={form.formState.errors.daysDue?.message} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="payment-term-description">{t("fields.description")}</label>
              <Input id="payment-term-description" {...form.register("description")} />
              <FieldError message={form.formState.errors.description?.message} />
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
