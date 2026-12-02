"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";

import { FieldError } from "@/components/form/field-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ImageUpload } from "@/components/ui/image-upload";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { saveItemAction } from "@/features/catalog/actions/catalog-actions";
import { itemSchema, type ItemFormValues } from "@/features/catalog/schemas";
import type { CatalogCategoryRecord, ItemRecord, TaxProfileRecord } from "@/features/catalog/types";
import type { ActionResult } from "@/features/_shared/types/action-result";
import type { Locale } from "@/lib/i18n";

type ItemFormProps = {
  tenantId: string;
  currentUserId?: string | null;
  currentUserEmail?: string | null;
  item?: ItemRecord | null;
  categories: CatalogCategoryRecord[];
  taxProfiles: TaxProfileRecord[];
  imageUrl?: string | null;
};

const translationLocales = ["en", "de", "fr"] as const;

export function ItemForm({ tenantId, currentUserId, currentUserEmail, item, categories, taxProfiles, imageUrl }: ItemFormProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Catalog.itemForm");
  const common = useTranslations("Catalog.common");
  const [actionResult, setActionResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  const form = useForm<ItemFormValues>({
    resolver: zodResolver(itemSchema),
    defaultValues: {
      sku: item?.sku ?? "",
      barcode: item?.barcode ?? "",
      itemType: item?.item_type ?? "product",
      nameTranslations: item?.name_translations ?? { en: "", de: "", fr: "" },
      descriptionTranslations: item?.description_translations ?? { en: "", de: "", fr: "" },
      categoryId: item?.category_id ?? "",
      subcategoryId: item?.subcategory_id ?? null,
      unitOfMeasure: item?.unit_of_measure ?? "pcs",
      taxProfileId: item?.tax_profile_id ?? "",
      basePrice: item?.base_price ?? 0,
      costPrice: item?.cost_price ?? undefined,
      trackInventory: item?.track_inventory ?? true,
      allowNegativeStock: item?.allow_negative_stock ?? false,
      reorderLevel: item?.reorder_level ?? undefined,
      isActive: item?.is_active ?? true,
      showInPos: item?.show_in_pos ?? true,
      isPosFavorite: item?.is_pos_favorite ?? false,
      isDailySpecial: item?.is_daily_special ?? false,
      promptQuantity: item?.prompt_quantity ?? false,
      promptNote: item?.prompt_note ?? false,
      isWeightedItem: item?.is_weighted_item ?? item?.requires_weight_prompt ?? false,
      requiresSerialNumber: item?.requires_serial_number ?? false,
      requiresImei: item?.requires_imei ?? false,
      requiresBatchNumber: item?.requires_batch_number ?? false,
      requiresExpiryDate: item?.requires_expiry_date ?? false,
      requiresKitchen: item?.requires_kitchen ?? false,
      requiresModifierSelection: item?.requires_modifier_selection ?? false,
      hasWarranty: item?.has_warranty ?? false,
      warrantyMonths: item?.warranty_months ?? undefined,
      ageRestricted: item?.age_restricted ?? false,
      minimumAge: item?.minimum_age ?? undefined,
      preparationTimeMinutes: item?.preparation_time_minutes ?? undefined,
      kitchenStation: item?.kitchen_station ?? "",
      availableFromTime: item?.available_from_time ?? "",
      availableToTime: item?.available_to_time ?? "",
      imagePath: item?.image_path ?? "",
    },
  });

  const categoryIdValue = useWatch({ control: form.control, name: "categoryId" });
  const subcategoryIdValue = useWatch({ control: form.control, name: "subcategoryId" });
  const imagePathValue = useWatch({ control: form.control, name: "imagePath" });
  const trackInventoryValue = useWatch({ control: form.control, name: "trackInventory" });
  const allowNegativeStockValue = useWatch({ control: form.control, name: "allowNegativeStock" });
  const isActiveValue = useWatch({ control: form.control, name: "isActive" });
  const showInPosValue = useWatch({ control: form.control, name: "showInPos" });
  const isPosFavoriteValue = useWatch({ control: form.control, name: "isPosFavorite" });
  const isDailySpecialValue = useWatch({ control: form.control, name: "isDailySpecial" });
  const promptQuantityValue = useWatch({ control: form.control, name: "promptQuantity" });
  const promptNoteValue = useWatch({ control: form.control, name: "promptNote" });
  const isWeightedItemValue = useWatch({ control: form.control, name: "isWeightedItem" });
  const requiresSerialNumberValue = useWatch({ control: form.control, name: "requiresSerialNumber" });
  const requiresImeiValue = useWatch({ control: form.control, name: "requiresImei" });
  const requiresBatchNumberValue = useWatch({ control: form.control, name: "requiresBatchNumber" });
  const requiresExpiryDateValue = useWatch({ control: form.control, name: "requiresExpiryDate" });
  const requiresKitchenValue = useWatch({ control: form.control, name: "requiresKitchen" });
  const requiresModifierSelectionValue = useWatch({ control: form.control, name: "requiresModifierSelection" });
  const hasWarrantyValue = useWatch({ control: form.control, name: "hasWarranty" });
  const ageRestrictedValue = useWatch({ control: form.control, name: "ageRestricted" });
  const isDirty = form.formState.isDirty;

  const topCategories = categories.filter((entry) => entry.level === "category");
  const subcategories = categories.filter((entry) => entry.level === "subcategory" && entry.parent_id === categoryIdValue);

  function getCategoryLabel(entry: CatalogCategoryRecord) {
    return entry.name_translations[locale] || entry.name_translations.en || entry.name_translations.de || entry.name_translations.fr || entry.id;
  }

  function onSubmit(values: ItemFormValues) {
    setActionResult(null);

    startTransition(async () => {
      const result = await saveItemAction({
        locale,
        tenantId,
        itemId: item?.id,
        values,
      });

      if (result && !result.ok) {
        setActionResult(result);
      }
    });
  }

  function behaviorCheckbox(
    name:
      | "showInPos"
      | "isPosFavorite"
      | "isDailySpecial"
      | "promptQuantity"
      | "promptNote"
      | "isWeightedItem"
      | "requiresSerialNumber"
      | "requiresImei"
      | "requiresBatchNumber"
      | "requiresExpiryDate"
      | "requiresKitchen"
      | "requiresModifierSelection"
      | "hasWarranty"
      | "ageRestricted",
    checked: boolean | undefined,
  ) {
    return (
      <label className="flex items-center gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3 text-sm">
        <Checkbox
          checked={Boolean(checked)}
          onChange={(event) =>
            form.setValue(name, event.target.checked, { shouldDirty: true })
          }
        />
        {t(`behavior.fields.${name}`)}
      </label>
    );
  }

  return (
    <form className="space-y-6" onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <div className="rounded-[24px] border border-white/70 bg-white/88 px-5 py-4 text-sm text-[var(--muted-foreground)]">
        {isDirty ? t("dirtyState.dirty") : t("dirtyState.pristine")}
      </div>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("sections.basic.title")}</CardTitle>
          <CardDescription>{t("sections.basic.description")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="sku">{t("sku")}</label>
            <Input id="sku" {...form.register("sku")} />
            <FieldError message={form.formState.errors.sku?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="barcode">{t("barcode")}</label>
            <Input id="barcode" {...form.register("barcode")} />
            <FieldError message={form.formState.errors.barcode?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="itemType">{t("itemType")}</label>
            <Select id="itemType" {...form.register("itemType")}>
              <option value="product">{t("itemTypes.product")}</option>
              <option value="service">{t("itemTypes.service")}</option>
              <option value="bundle">{t("itemTypes.bundle")}</option>
            </Select>
            <FieldError message={form.formState.errors.itemType?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="unitOfMeasure">{t("unitOfMeasure")}</label>
            <Input id="unitOfMeasure" {...form.register("unitOfMeasure")} />
            <FieldError message={form.formState.errors.unitOfMeasure?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="categoryId">{t("category")}</label>
            <Select
              id="categoryId"
              value={categoryIdValue}
              onChange={(event) => {
                form.setValue("categoryId", event.target.value, { shouldDirty: true });
                form.setValue("subcategoryId", null, { shouldDirty: true });
              }}
            >
              <option value="">{t("selectPlaceholder")}</option>
              {topCategories.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {getCategoryLabel(entry)}
                </option>
              ))}
            </Select>
            <FieldError message={form.formState.errors.categoryId?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="subcategoryId">{t("subcategory")}</label>
            <Select
              id="subcategoryId"
              value={subcategoryIdValue ?? ""}
              onChange={(event) => {
                form.setValue("subcategoryId", event.target.value || null, { shouldDirty: true });
              }}
            >
              <option value="">{t("selectPlaceholder")}</option>
              {subcategories.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {getCategoryLabel(entry)}
                </option>
              ))}
            </Select>
            <FieldError message={form.formState.errors.subcategoryId?.message} />
          </div>
        </CardContent>
      </Card>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("sections.translations.title")}</CardTitle>
          <CardDescription>{t("sections.translations.description")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 xl:grid-cols-3">
          {translationLocales.map((translationLocale) => (
            <div key={translationLocale} className="rounded-2xl border bg-[var(--muted)] p-4">
              <div className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
                {t(`localeLabels.${translationLocale}`)}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor={`name-${translationLocale}`}>
                  {t(`name.${translationLocale}`)}
                </label>
                <Input id={`name-${translationLocale}`} {...form.register(`nameTranslations.${translationLocale}`)} />
                <FieldError message={form.formState.errors.nameTranslations?.[translationLocale]?.message} />
              </div>
              <div className="mt-4 space-y-2">
                <label className="text-sm font-medium" htmlFor={`description-${translationLocale}`}>
                  {t(`description.${translationLocale}`)}
                </label>
                <Textarea id={`description-${translationLocale}`} {...form.register(`descriptionTranslations.${translationLocale}`)} />
                <FieldError message={form.formState.errors.descriptionTranslations?.[translationLocale]?.message} />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("sections.pricing.title")}</CardTitle>
          <CardDescription>{t("sections.pricing.description")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="taxProfileId">{t("taxProfile")}</label>
            <Select id="taxProfileId" {...form.register("taxProfileId")}>
              <option value="">{t("selectPlaceholder")}</option>
              {taxProfiles.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name} ({entry.rate_percent}%)
                </option>
              ))}
            </Select>
            <FieldError message={form.formState.errors.taxProfileId?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="basePrice">{t("basePrice")}</label>
            <Input id="basePrice" type="number" step="0.01" {...form.register("basePrice")} />
            <FieldError message={form.formState.errors.basePrice?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="costPrice">{t("costPrice")}</label>
            <Input id="costPrice" type="number" step="0.01" {...form.register("costPrice")} />
            <FieldError message={form.formState.errors.costPrice?.message} />
          </div>
        </CardContent>
      </Card>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("sections.inventory.title")}</CardTitle>
          <CardDescription>{t("sections.inventory.description")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="reorderLevel">{t("reorderLevel")}</label>
            <Input id="reorderLevel" type="number" step="1" {...form.register("reorderLevel")} disabled={!trackInventoryValue} />
            <FieldError message={form.formState.errors.reorderLevel?.message} />
          </div>
          <div className="space-y-3 lg:col-span-2">
            <label className="flex items-center gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3 text-sm">
              <Checkbox checked={trackInventoryValue} onChange={(event) => form.setValue("trackInventory", event.target.checked, { shouldDirty: true })} />
              {t("trackInventory")}
            </label>
            <label className="flex items-center gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3 text-sm">
              <Checkbox
                checked={allowNegativeStockValue}
                disabled={!trackInventoryValue}
                onChange={(event) => form.setValue("allowNegativeStock", event.target.checked, { shouldDirty: true })}
              />
              {t("allowNegativeStock")}
            </label>
            <label className="flex items-center gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3 text-sm">
              <Checkbox checked={isActiveValue} onChange={(event) => form.setValue("isActive", event.target.checked, { shouldDirty: true })} />
              {t("isActive")}
            </label>
          </div>
        </CardContent>
      </Card>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("sections.behavior.title")}</CardTitle>
          <CardDescription>{t("sections.behavior.description")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <div className="mb-3 text-sm font-medium">{t("behavior.groups.visibility")}</div>
            <div className="grid gap-3 md:grid-cols-2">
              {behaviorCheckbox("showInPos", showInPosValue)}
            </div>
          </div>
          <div>
            <div className="mb-3 text-sm font-medium">{t("behavior.groups.quickSale")}</div>
            <div className="grid gap-3 md:grid-cols-2">
              {behaviorCheckbox("isPosFavorite", isPosFavoriteValue)}
              {behaviorCheckbox("isDailySpecial", isDailySpecialValue)}
            </div>
          </div>
          <div>
            <div className="mb-3 text-sm font-medium">{t("behavior.groups.prompts")}</div>
            <div className="grid gap-3 md:grid-cols-2">
              {behaviorCheckbox("promptQuantity", promptQuantityValue)}
              {behaviorCheckbox("promptNote", promptNoteValue)}
            </div>
          </div>
          <div>
            <div className="mb-3 text-sm font-medium">{t("behavior.groups.industry")}</div>
            <div className="grid gap-3 md:grid-cols-2">
              {behaviorCheckbox("isWeightedItem", isWeightedItemValue)}
              {behaviorCheckbox("requiresSerialNumber", requiresSerialNumberValue)}
              {behaviorCheckbox("requiresImei", requiresImeiValue)}
              {behaviorCheckbox("requiresBatchNumber", requiresBatchNumberValue)}
              {behaviorCheckbox("requiresExpiryDate", requiresExpiryDateValue)}
              {behaviorCheckbox("requiresKitchen", requiresKitchenValue)}
              {behaviorCheckbox("requiresModifierSelection", requiresModifierSelectionValue)}
            </div>
            <div className="mt-4 grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="preparationTimeMinutes">
                  {t("behavior.fields.preparationTimeMinutes")}
                </label>
                <Input id="preparationTimeMinutes" type="number" step="1" min="0" {...form.register("preparationTimeMinutes")} />
                <FieldError message={form.formState.errors.preparationTimeMinutes?.message} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="kitchenStation">
                  {t("behavior.fields.kitchenStation")}
                </label>
                <Input id="kitchenStation" {...form.register("kitchenStation")} />
                <FieldError message={form.formState.errors.kitchenStation?.message} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="availableFromTime">
                  {t("behavior.fields.availableFromTime")}
                </label>
                <Input id="availableFromTime" type="time" {...form.register("availableFromTime")} />
                <FieldError message={form.formState.errors.availableFromTime?.message} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="availableToTime">
                  {t("behavior.fields.availableToTime")}
                </label>
                <Input id="availableToTime" type="time" {...form.register("availableToTime")} />
                <FieldError message={form.formState.errors.availableToTime?.message} />
              </div>
            </div>
          </div>
          <div>
            <div className="mb-3 text-sm font-medium">{t("behavior.groups.warrantyRestriction")}</div>
            <div className="grid gap-3 md:grid-cols-2">
              {behaviorCheckbox("hasWarranty", hasWarrantyValue)}
              {behaviorCheckbox("ageRestricted", ageRestrictedValue)}
            </div>
            <div className="mt-4 grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="warrantyMonths">
                  {t("behavior.fields.warrantyMonths")}
                </label>
                <Input id="warrantyMonths" type="number" step="1" min="0" {...form.register("warrantyMonths")} />
                <FieldError message={form.formState.errors.warrantyMonths?.message} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="minimumAge">
                  {t("behavior.fields.minimumAge")}
                </label>
                <Input id="minimumAge" type="number" step="1" min="0" {...form.register("minimumAge")} />
                <FieldError message={form.formState.errors.minimumAge?.message} />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("sections.media.title")}</CardTitle>
          <CardDescription>{t("sections.media.description")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <ImageUpload
            value={imagePathValue ?? ""}
            signedUrl={imageUrl}
            onChange={(path) => form.setValue("imagePath", path, { shouldDirty: true })}
          />
          <FieldError message={form.formState.errors.imagePath?.message} />
        </CardContent>
      </Card>

      {actionResult && !actionResult.ok ? (
        <div className="rounded-2xl border border-[var(--danger-soft)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">
          <div className="font-medium">{actionResult.code === "validation" ? common("messages.validation") : actionResult.error}</div>
          {process.env.NODE_ENV === "development" ? (
            <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl border border-red-200 bg-white/70 p-3 text-xs text-slate-800">
              {JSON.stringify(actionResult, null, 2)}
            </pre>
          ) : null}
        </div>
      ) : null}

      {process.env.NODE_ENV === "development" ? (
        <div className="rounded-2xl border border-dashed bg-[var(--muted)] px-4 py-3 text-xs text-[var(--muted-foreground)]">
          <div>tenantId: {tenantId || "missing"}</div>
          <div>user: {currentUserEmail ?? currentUserId ?? "unknown"}</div>
          <div>target table: catalog_items</div>
          <div>last action: {actionResult ? JSON.stringify(actionResult.debug ?? null) : "none"}</div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? t("submitting") : t("submit")}
        </Button>
        <span className="text-sm text-[var(--muted-foreground)]">{t("submitHint")}</span>
      </div>
    </form>
  );
}
