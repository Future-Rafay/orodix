"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { FieldError } from "@/components/form/field-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { deleteCustomerItemPriceAction, saveCustomerItemPriceAction } from "@/features/customers/actions/customer-actions";
import { customerItemPriceSchema, type CustomerItemPriceFormValues } from "@/features/customers/schemas";
import type { CustomerItemPriceRecord } from "@/features/customers/types";
import type { ItemRecord } from "@/features/catalog/types";
import type { Locale } from "@/lib/i18n";

type CustomerPricingOverridesManagerProps = {
  tenantId: string;
  customerId: string;
  items: ItemRecord[];
  priceRules: CustomerItemPriceRecord[];
};

function getItemLabel(item: ItemRecord, locale: Locale) {
  return item.name_translations[locale] || item.name_translations.en || item.sku;
}

export function CustomerPricingOverridesManager({
  tenantId,
  customerId,
  items,
  priceRules,
}: CustomerPricingOverridesManagerProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Customers.detail.pricingManager");
  const common = useTranslations("Customers.common");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const editing = priceRules.find((rule) => rule.id === editingId) ?? null;

  const availableItems = useMemo(() => items.filter((item) => item.is_active), [items]);
  const form = useForm<CustomerItemPriceFormValues>({
    resolver: zodResolver(customerItemPriceSchema),
    values: {
      itemId: editing?.item_id ?? availableItems[0]?.id ?? "",
      fixedPrice: editing?.fixed_price ?? undefined,
      discountPercent: editing?.discount_percent ?? undefined,
    },
  });

  function resetEditor() {
    setEditingId(null);
    setServerMessage(null);
    form.reset({
      itemId: availableItems[0]?.id ?? "",
      fixedPrice: undefined,
      discountPercent: undefined,
    });
  }

  function onSubmit(values: CustomerItemPriceFormValues) {
    setServerMessage(null);

    startTransition(async () => {
      const result = await saveCustomerItemPriceAction({
        locale,
        tenantId,
        customerId,
        priceRuleId: editingId ?? undefined,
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
    <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("listTitle")}</CardTitle>
          <CardDescription>{t("listDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {priceRules.length ? (
            priceRules.map((rule) => {
              const item = items.find((entry) => entry.id === rule.item_id);
              return (
                <div key={rule.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3">
                  <div>
                    <div className="font-medium">{item ? getItemLabel(item, locale) : rule.item_id}</div>
                    <div className="text-sm text-[var(--muted-foreground)]">{item?.sku ?? "-"}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span>{t("fixedPriceLabel", { value: rule.fixed_price ?? "-" })}</span>
                    <span>{t("discountPercentLabel", { value: rule.discount_percent ?? 0 })}</span>
                    <Button type="button" variant="ghost" onClick={() => setEditingId(rule.id)}>
                      {t("actions.edit")}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() =>
                        startTransition(async () => {
                          const result = await deleteCustomerItemPriceAction({
                            locale,
                            tenantId,
                            customerId,
                            priceRuleId: rule.id,
                          });
                          if (result?.status === "error") {
                            setServerMessage(result.message);
                          }
                        })
                      }
                    >
                      {t("actions.remove")}
                    </Button>
                  </div>
                </div>
              );
            })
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
              <label className="text-sm font-medium" htmlFor="customer-item-rule-item">{t("fields.item")}</label>
              <Select id="customer-item-rule-item" {...form.register("itemId")}>
                {availableItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {getItemLabel(item, locale)} ({item.sku})
                  </option>
                ))}
              </Select>
              <FieldError message={form.formState.errors.itemId?.message} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="customer-item-rule-fixed">{t("fields.fixedPrice")}</label>
              <Input id="customer-item-rule-fixed" type="number" step="0.01" {...form.register("fixedPrice")} />
              <FieldError message={form.formState.errors.fixedPrice?.message} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="customer-item-rule-discount">{t("fields.discountPercent")}</label>
              <Input id="customer-item-rule-discount" type="number" step="0.01" {...form.register("discountPercent")} />
              <FieldError message={form.formState.errors.discountPercent?.message} />
            </div>
            {serverMessage ? (
              <p className="rounded-2xl border border-[var(--danger-soft)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">
                {common(`messages.${serverMessage}`)}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={isPending || availableItems.length === 0}>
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
