"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";

import { FieldError } from "@/components/form/field-error";
import { StatusBadge } from "@/components/layout/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  deleteProductGroupItemAction,
  saveProductGroupAction,
  saveProductGroupItemAction,
  toggleProductGroupActiveAction,
} from "@/features/ecommerce/actions/product-group-actions";
import type { ActionResult } from "@/features/_shared/types/action-result";
import { getItemDisplayName } from "@/features/catalog/display";
import { productGroupItemSchema, productGroupSchema, type ProductGroupItemValues, type ProductGroupValues } from "@/features/ecommerce/schemas";
import type { ProductGroupItemRecord, ProductGroupRecord } from "@/features/ecommerce/types";
import type { ItemRecord } from "@/features/catalog/types";
import type { Locale } from "@/lib/i18n";

type ProductGroupManagerProps = {
  tenantId: string;
  groups: ProductGroupRecord[];
  assignments: ProductGroupItemRecord[];
  items: ItemRecord[];
  selectedGroupId?: string;
};

export function ProductGroupManager({
  tenantId,
  groups,
  assignments,
  items,
  selectedGroupId,
}: ProductGroupManagerProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Catalog.productGrouping");
  const common = useTranslations("Catalog.common");
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(null);
  const [actionResult, setActionResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const groupEditing = groups.find((group) => group.id === editingGroupId) ?? null;
  const assignmentEditing = assignments.find((assignment) => assignment.id === editingAssignmentId) ?? null;
  const activeItems = useMemo(() => items.filter((item) => item.is_active), [items]);
  const [currentGroupId, setCurrentGroupId] = useState<string>(
    groupEditing?.id ?? assignmentEditing?.product_group_id ?? selectedGroupId ?? groups[0]?.id ?? "",
  );

  const groupForm = useForm<ProductGroupValues>({
    resolver: zodResolver(productGroupSchema),
    values: {
      code: groupEditing?.code ?? "",
      name: groupEditing?.name ?? "",
      groupType: groupEditing?.group_type ?? "manual",
      isActive: groupEditing?.is_active ?? true,
    },
  });
  const assignmentForm = useForm<ProductGroupItemValues>({
    resolver: zodResolver(productGroupItemSchema),
    values: {
      itemId: assignmentEditing?.item_id ?? activeItems[0]?.id ?? "",
      sortOrder: assignmentEditing?.sort_order ?? 0,
    },
  });
  const isGroupActive = useWatch({ control: groupForm.control, name: "isActive" });

  function resetGroupEditor() {
    setEditingGroupId(null);
    setActionResult(null);
    groupForm.reset({ code: "", name: "", groupType: "manual", isActive: true });
  }

  function resetAssignmentEditor() {
    setEditingAssignmentId(null);
    setActionResult(null);
    assignmentForm.reset({ itemId: activeItems[0]?.id ?? "", sortOrder: 0 });
  }

  function submitGroup(values: ProductGroupValues) {
    setActionResult(null);
    startTransition(async () => {
      const result = await saveProductGroupAction({
        locale,
        tenantId,
        productGroupId: editingGroupId ?? undefined,
        values,
      });
      if (result && !result.ok) {
        setActionResult(result);
        return;
      }
      resetGroupEditor();
    });
  }

  function submitAssignment(values: ProductGroupItemValues) {
    if (!currentGroupId) {
      setActionResult({ ok: false, error: "Validation failed", code: "validation" });
      return;
    }
    setActionResult(null);
    startTransition(async () => {
      const result = await saveProductGroupItemAction({
        locale,
        tenantId,
        productGroupId: assignmentEditing?.product_group_id ?? currentGroupId,
        productGroupItemId: editingAssignmentId ?? undefined,
        values,
      });
      if (result?.status === "error") {
        setActionResult({ ok: false, error: result.message, code: result.message });
        return;
      }
      resetAssignmentEditor();
    });
  }

  const visibleAssignments = assignments.filter((assignment) => (currentGroupId ? assignment.product_group_id === currentGroupId : true));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("groups.tableTitle")}</CardTitle>
            <CardDescription>{t("groups.tableDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {groups.length ? (
              groups.map((group) => (
                <div key={group.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3">
                  <div>
                    <div className="font-medium">{group.name}</div>
                    <div className="text-sm text-[var(--muted-foreground)]">{group.code} · {group.group_type}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusBadge
                      status={group.is_active ? "active" : "warning"}
                      label={group.is_active ? t("states.active") : t("states.inactive")}
                    />
                    <Button type="button" variant="ghost" onClick={() => setCurrentGroupId(group.id)}>
                      {t("actions.select")}
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => setEditingGroupId(group.id)}>
                      {t("actions.edit")}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() =>
                        startTransition(async () => {
                          const result = await toggleProductGroupActiveAction({
                            locale,
                            tenantId,
                            productGroupId: group.id,
                            isActive: !group.is_active,
                          });
                          if (result?.status === "error") {
                            setActionResult({ ok: false, error: result.message, code: result.message });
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
                {t("groups.empty")}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{groupEditing ? t("groups.editor.editTitle") : t("groups.editor.createTitle")}</CardTitle>
            <CardDescription>{groupEditing ? t("groups.editor.editDescription") : t("groups.editor.createDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={groupForm.handleSubmit(submitGroup)} noValidate>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="product-group-code">{t("groups.fields.code")}</label>
                <Input id="product-group-code" {...groupForm.register("code")} />
                <FieldError message={groupForm.formState.errors.code?.message} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="product-group-name">{t("groups.fields.name")}</label>
                <Input id="product-group-name" {...groupForm.register("name")} />
                <FieldError message={groupForm.formState.errors.name?.message} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="product-group-type">{t("groups.fields.groupType")}</label>
                <Input id="product-group-type" {...groupForm.register("groupType")} />
                <FieldError message={groupForm.formState.errors.groupType?.message} />
              </div>
              <label className="flex items-center gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3 text-sm">
                <Checkbox
                  checked={isGroupActive}
                  onChange={(event) => groupForm.setValue("isActive", event.target.checked, { shouldDirty: true })}
                />
                {t("groups.fields.isActive")}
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
                  {isPending ? t("actions.saving") : groupEditing ? t("actions.saveChanges") : t("actions.create")}
                </Button>
                {groupEditing ? (
                  <Button type="button" variant="secondary" onClick={resetGroupEditor}>
                    {t("actions.cancel")}
                  </Button>
                ) : null}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("assignments.tableTitle")}</CardTitle>
            <CardDescription>{t("assignments.tableDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="product-group-selected">{t("assignments.fields.productGroup")}</label>
              <Select id="product-group-selected" value={currentGroupId} onChange={(event) => setCurrentGroupId(event.target.value)}>
                <option value="">{t("filters.selectGroup")}</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </Select>
            </div>
            {visibleAssignments.length ? (
              visibleAssignments.map((assignment) => {
                const item = items.find((entry) => entry.id === assignment.item_id);
                return (
                  <div key={assignment.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3">
                    <div>
                      <div className="font-medium">{item ? getItemDisplayName(item, locale) : assignment.item_id}</div>
                      <div className="text-sm text-[var(--muted-foreground)]">{item?.sku ?? "-"}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-sm text-[var(--muted-foreground)]">{t("assignments.sortOrderLabel", { value: assignment.sort_order })}</span>
                      <Button type="button" variant="ghost" onClick={() => setEditingAssignmentId(assignment.id)}>
                        {t("actions.edit")}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                          startTransition(async () => {
                            const result = await deleteProductGroupItemAction({
                              locale,
                              tenantId,
                              productGroupId: assignment.product_group_id,
                              productGroupItemId: assignment.id,
                            });
                            if (result?.status === "error") {
                              setActionResult({ ok: false, error: result.message, code: result.message });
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
                {t("assignments.empty")}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{assignmentEditing ? t("assignments.editor.editTitle") : t("assignments.editor.createTitle")}</CardTitle>
            <CardDescription>{assignmentEditing ? t("assignments.editor.editDescription") : t("assignments.editor.createDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={assignmentForm.handleSubmit(submitAssignment)} noValidate>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="product-group-assignment-item">{t("assignments.fields.item")}</label>
                <Select id="product-group-assignment-item" {...assignmentForm.register("itemId")}>
                  {activeItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {getItemDisplayName(item, locale)} ({item.sku})
                    </option>
                  ))}
                </Select>
                <FieldError message={assignmentForm.formState.errors.itemId?.message} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="product-group-assignment-sort">{t("assignments.fields.sortOrder")}</label>
                <Input id="product-group-assignment-sort" type="number" step="1" {...assignmentForm.register("sortOrder")} />
                <FieldError message={assignmentForm.formState.errors.sortOrder?.message} />
              </div>
              {actionResult && !actionResult.ok ? (
                <p className="rounded-2xl border border-[var(--danger-soft)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">
                  {actionResult.code === "validation" ? common("messages.validation") : actionResult.error}
                  {process.env.NODE_ENV === "development" ? (
                    <span className="mt-2 block whitespace-pre-wrap text-xs text-slate-800">{JSON.stringify(actionResult, null, 2)}</span>
                  ) : null}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" disabled={isPending || !currentGroupId || activeItems.length === 0}>
                  {isPending ? t("actions.saving") : assignmentEditing ? t("actions.saveChanges") : t("actions.addItem")}
                </Button>
                {assignmentEditing ? (
                  <Button type="button" variant="secondary" onClick={resetAssignmentEditor}>
                    {t("actions.cancel")}
                  </Button>
                ) : null}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
