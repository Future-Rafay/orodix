"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";

import { saveCategoryAction } from "@/features/catalog/actions/catalog-actions";
import { categorySchema, type CategoryFormValues } from "@/features/catalog/schemas";
import type { CatalogCategoryRecord } from "@/features/catalog/types";
import type { ActionResult } from "@/features/_shared/types/action-result";
import type { Locale } from "@/lib/i18n";
import { FieldError } from "@/components/form/field-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

type CategoryFormProps = {
  tenantId: string;
  currentUserId?: string | null;
  currentUserEmail?: string | null;
  category?: CatalogCategoryRecord | null;
  categories: CatalogCategoryRecord[];
};

export function CategoryForm({ tenantId, currentUserId, currentUserEmail, category, categories }: CategoryFormProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Catalog.categoryForm");
  const common = useTranslations("Catalog.common");
  const [actionResult, setActionResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      code: category?.code ?? "",
      parentId: category?.parent_id ?? null,
      level: category?.level ?? "category",
      isActive: category?.is_active ?? true,
      nameTranslations: category?.name_translations ?? { en: "", de: "", fr: "" },
    },
  });
  const parentIdValue = useWatch({ control: form.control, name: "parentId" });
  const isActiveValue = useWatch({ control: form.control, name: "isActive" });

  function onSubmit(values: CategoryFormValues) {
    setActionResult(null);

    startTransition(async () => {
      const result = await saveCategoryAction({
        locale,
        tenantId,
        categoryId: category?.id,
        values,
      });

      if (result && !result.ok) {
        setActionResult(result);
      }
    });
  }

  const availableParents = categories.filter((entry) => entry.level === "category" && entry.id !== category?.id);

  return (
    <Card className="border-white/70 bg-white/88">
      <CardContent className="p-6">
        <form className="grid gap-5 md:grid-cols-2" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="code">
              {t("code")}
            </label>
            <Input id="code" {...form.register("code")} />
            <FieldError message={form.formState.errors.code?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="level">
              {t("level")}
            </label>
            <Select id="level" {...form.register("level")}>
              <option value="category">{t("levels.category")}</option>
              <option value="subcategory">{t("levels.subcategory")}</option>
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="parentId">
              {t("parent")}
            </label>
            <Select
              id="parentId"
              value={parentIdValue ?? ""}
              onChange={(event) => {
                form.setValue("parentId", event.target.value || null, { shouldDirty: true });
              }}
            >
              <option value="">{t("parentNone")}</option>
              {availableParents.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name_translations.en}
                </option>
              ))}
            </Select>
          </div>
          {(["en", "de", "fr"] as const).map((lang) => (
            <div key={lang} className="space-y-2">
              <label className="text-sm font-medium" htmlFor={`name-${lang}`}>
                {t(`name.${lang}`)}
              </label>
              <Input id={`name-${lang}`} {...form.register(`nameTranslations.${lang}`)} />
              <FieldError message={form.formState.errors.nameTranslations?.[lang]?.message ?? form.formState.errors.nameTranslations?.message} />
            </div>
          ))}
          <label className="flex items-center gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3 text-sm md:col-span-2">
            <Checkbox checked={isActiveValue} onChange={(event) => form.setValue("isActive", event.target.checked, { shouldDirty: true })} />
            {t("isActive")}
          </label>
          {actionResult && !actionResult.ok ? (
            <div className="rounded-2xl border border-[var(--danger-soft)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)] md:col-span-2">
              <div className="font-medium">{actionResult.code === "validation" ? common("messages.validation") : actionResult.error}</div>
              {process.env.NODE_ENV === "development" ? (
                <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl border border-red-200 bg-white/70 p-3 text-xs text-slate-800">
                  {JSON.stringify(actionResult, null, 2)}
                </pre>
              ) : null}
            </div>
          ) : null}
          {process.env.NODE_ENV === "development" ? (
            <div className="rounded-2xl border border-dashed bg-[var(--muted)] px-4 py-3 text-xs text-[var(--muted-foreground)] md:col-span-2">
              <div>tenantId: {tenantId || "missing"}</div>
              <div>user: {currentUserEmail ?? currentUserId ?? "unknown"}</div>
              <div>target table: catalog_categories</div>
              <div>last action: {actionResult ? JSON.stringify(actionResult.debug ?? null) : "none"}</div>
            </div>
          ) : null}
          <div className="md:col-span-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? t("submitting") : t("submit")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
