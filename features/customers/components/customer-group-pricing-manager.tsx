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
import {
  deleteCustomerGroupItemPriceAction,
  saveCustomerGroupItemPriceAction,
} from "@/features/customers/actions/customer-actions";
import { customerGroupItemPriceSchema, type CustomerGroupItemPriceFormValues } from "@/features/customers/schemas";
import type { CustomerGroupItemPriceRecord, CustomerGroupRecord } from "@/features/customers/types";
import type { ItemRecord } from "@/features/catalog/types";
import type { Locale } from "@/lib/i18n";

type CustomerGroupPricingManagerProps = {
  tenantId: string;
  groups: CustomerGroupRecord[];
  items: ItemRecord[];
  priceRules: CustomerGroupItemPriceRecord[];
  selectedGroupId?: string;
};

function getItemLabel(item: ItemRecord, locale: Locale) {
  return item.name_translations[locale] || item.name_translations.en || item.sku;
}

export function CustomerGroupPricingManager({
  tenantId,
  groups,
  items,
  priceRules,
  selectedGroupId,
}: CustomerGroupPricingManagerProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Customers.pricingRules");
  const common = useTranslations("Customers.common");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const editing = priceRules.find((rule) => rule.id === editingId) ?? null;
  const activeItems = useMemo(() => items.filter((item) => item.is_active), [items]);
  const activeGroups = useMemo(() => groups.filter((group) => group.is_active), [groups]);
  const [currentGroupId, setCurrentGroupId] = useState<string>(editing?.customer_group_id ?? selectedGroupId ?? activeGroups[0]?.id ?? "");
  const visibleRules = priceRules.filter((rule) => (currentGroupId ? rule.customer_group_id === currentGroupId : true));

  const form = useForm<CustomerGroupItemPriceFormValues>({
    resolver: zodResolver(customerGroupItemPriceSchema),
    values: {
      itemId: editing?.item_id ?? activeItems[0]?.id ?? "",
      fixedPrice: editing?.fixed_price ?? undefined,
      discountPercent: editing?.discount_percent ?? undefined,
    },
  });

  function resetEditor() {
    setEditingId(null);
    setServerMessage(null);
    form.reset({
      itemId: activeItems[0]?.id ?? "",
      fixedPrice: undefined,
      discountPercent: undefined,
    });
  }

  function onSubmit(values: CustomerGroupItemPriceFormValues) {
    if (!currentGroupId) {
      setServerMessage("validation");
      return;
    }

    setServerMessage(null);

    startTransition(async () => {
      const result = await saveCustomerGroupItemPriceAction({
        locale,
        tenantId,
        customerGroupId: editing?.customer_group_id ?? currentGroupId,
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
    <div className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("tableTitle")}</CardTitle>
          <CardDescription>{t("tableDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="pricing-group-filter">{t("fields.customerGroup")}</label>
              <Select id="pricing-group-filter" value={currentGroupId} onChange={(event) => setCurrentGroupId(event.target.value)}>
                <option value="">{t("filters.selectGroup")}</option>
                {activeGroups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="rounded-2xl border bg-[var(--muted)] px-4 py-3">
              <div className="text-sm text-[var(--muted-foreground)]">{t("fields.groupDefaultDiscount")}</div>
              <div className="mt-1 font-medium">
                {t("groupDefaultDiscountLabel", {
                  percent: activeGroups.find((group) => group.id === currentGroupId)?.default_discount_percent ?? 0,
                })}
              </div>
            </div>
          </div>
          {visibleRules.length ? (
            visibleRules.map((rule) => {
              const item = items.find((entry) => entry.id === rule.item_id);
              const group = groups.find((entry) => entry.id === rule.customer_group_id);
              return (
                <div key={rule.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3">
                  <div>
                    <div className="font-medium">{item ? getItemLabel(item, locale) : rule.item_id}</div>
                    <div className="text-sm text-[var(--muted-foreground)]">
                      {(group?.name ?? "-")} · {(item?.sku ?? "-")}
                    </div>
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
                          const result = await deleteCustomerGroupItemPriceAction({
                            locale,
                            tenantId,
                            customerGroupId: rule.customer_group_id,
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
              <label className="text-sm font-medium" htmlFor="pricing-rule-group">{t("fields.customerGroup")}</label>
              <Select
                id="pricing-rule-group"
                value={editing?.customer_group_id ?? currentGroupId}
                onChange={(event) => {
                  setCurrentGroupId(event.target.value);
                  setEditingId(null);
                }}
              >
                <option value="">{t("filters.selectGroup")}</option>
                {activeGroups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="pricing-rule-item">{t("fields.item")}</label>
              <Select id="pricing-rule-item" {...form.register("itemId")}>
                {activeItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {getItemLabel(item, locale)} ({item.sku})
                  </option>
                ))}
              </Select>
              <FieldError message={form.formState.errors.itemId?.message} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="pricing-rule-fixed">{t("fields.fixedPrice")}</label>
              <Input id="pricing-rule-fixed" type="number" step="0.01" {...form.register("fixedPrice")} />
              <FieldError message={form.formState.errors.fixedPrice?.message} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="pricing-rule-discount">{t("fields.discountPercent")}</label>
              <Input id="pricing-rule-discount" type="number" step="0.01" {...form.register("discountPercent")} />
              <FieldError message={form.formState.errors.discountPercent?.message} />
            </div>
            {serverMessage ? (
              <p className="rounded-2xl border border-[var(--danger-soft)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">
                {common(`messages.${serverMessage}`)}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={isPending || activeGroups.length === 0 || activeItems.length === 0}>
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
