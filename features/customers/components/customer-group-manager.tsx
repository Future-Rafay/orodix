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
import {
  saveCustomerGroupAction,
  toggleCustomerGroupActiveAction,
} from "@/features/customers/actions/customer-actions";
import { customerGroupSchema, type CustomerGroupFormValues } from "@/features/customers/schemas";
import type { CustomerGroupRecord } from "@/features/customers/types";
import type { Locale } from "@/lib/i18n";

type CustomerGroupManagerProps = {
  tenantId: string;
  groups: CustomerGroupRecord[];
};

export function CustomerGroupManager({ tenantId, groups }: CustomerGroupManagerProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Customers.groups");
  const common = useTranslations("Customers.common");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const editing = groups.find((entry) => entry.id === editingId) ?? null;

  const form = useForm<CustomerGroupFormValues>({
    resolver: zodResolver(customerGroupSchema),
    values: {
      name: editing?.name ?? "",
      defaultDiscountPercent: editing?.default_discount_percent ?? 0,
      isActive: editing?.is_active ?? true,
    },
  });
  const defaultDiscountPercent = useWatch({ control: form.control, name: "defaultDiscountPercent" });
  const isActive = useWatch({ control: form.control, name: "isActive" });

  function resetEditor() {
    setEditingId(null);
    setServerMessage(null);
    form.reset({ name: "", defaultDiscountPercent: 0, isActive: true });
  }

  function onSubmit(values: CustomerGroupFormValues) {
    setServerMessage(null);

    startTransition(async () => {
      const result = await saveCustomerGroupAction({
        locale,
        tenantId,
        customerGroupId: editingId ?? undefined,
        values,
      });

      if (result?.status === "error") {
        setServerMessage(result.message);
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
          {groups.length ? (
            groups.map((group) => (
              <div key={group.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3">
                <div className="font-medium">{group.name}</div>
                <div className="text-sm text-[var(--muted-foreground)]">{t("defaultDiscountLabel", { percent: group.default_discount_percent ?? 0 })}</div>
                <div className="flex flex-wrap items-center gap-3">
                  <StatusBadge
                    status={group.is_active ? "active" : "warning"}
                    label={group.is_active ? t("states.active") : t("states.inactive")}
                  />
                  <Button type="button" variant="ghost" onClick={() => setEditingId(group.id)}>
                    {t("actions.edit")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      startTransition(async () => {
                        const result = await toggleCustomerGroupActiveAction({
                          locale,
                          tenantId,
                          customerGroupId: group.id,
                          isActive: !group.is_active,
                        });
                        if (result?.status === "error") {
                          setServerMessage(result.message);
                        }
                      })
                    }
                  >
                    {group.is_active ? t("actions.deactivate") : t("actions.activate")}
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
              <label className="text-sm font-medium" htmlFor="customer-group-name">{t("fields.name")}</label>
              <Input id="customer-group-name" {...form.register("name")} />
              <FieldError message={form.formState.errors.name?.message} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="customer-group-discount">{t("fields.defaultDiscountPercent")}</label>
              <Input id="customer-group-discount" type="number" step="0.01" {...form.register("defaultDiscountPercent")} />
              <FieldError message={form.formState.errors.defaultDiscountPercent?.message} />
              <p className="text-xs text-[var(--muted-foreground)]">{t("defaultDiscountLabel", { percent: Number(defaultDiscountPercent ?? 0) })}</p>
            </div>
            <label className="flex items-center gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3 text-sm">
              <Checkbox checked={isActive} onChange={(event) => form.setValue("isActive", event.target.checked, { shouldDirty: true })} />
              {t("fields.isActive")}
            </label>
            {serverMessage ? (
              <p className="rounded-2xl border border-[var(--danger-soft)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">
                {common(`messages.${serverMessage}`)}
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
