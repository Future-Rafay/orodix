"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { postInventoryAdjustmentAction } from "@/features/inventory/actions/inventory-actions";
import type { InventoryLocationRecord } from "@/features/inventory/types";
import type { ItemRecord } from "@/features/catalog/types";
import type { BranchSummary } from "@/features/tenant/types";
import type { Locale } from "@/lib/i18n";

type StockAdjustmentFormProps = {
  tenantId: string;
  branches: BranchSummary[];
  locations: InventoryLocationRecord[];
  items: ItemRecord[];
  defaultBranchId?: string | null;
};

function getItemLabel(item: ItemRecord, locale: Locale) {
  return item.name_translations[locale] || item.name_translations.en || item.name_translations.de || item.name_translations.fr || item.sku;
}

export function StockAdjustmentForm({
  tenantId,
  branches,
  locations,
  items,
  defaultBranchId,
}: StockAdjustmentFormProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Inventory.adjustments");
  const common = useTranslations("Inventory.common");
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [branchId, setBranchId] = useState(defaultBranchId ?? branches[0]?.id ?? "");
  const [locationId, setLocationId] = useState<string>("");
  const [itemId, setItemId] = useState<string>("");
  const [quantityDelta, setQuantityDelta] = useState<string>("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  const availableLocations = useMemo(
    () => locations.filter((entry) => entry.is_active && (!branchId || entry.branch_id === branchId)),
    [branchId, locations],
  );

  return (
    <Card className="border-white/70 bg-white/88">
      <CardHeader>
        <CardTitle>{t("form.title")}</CardTitle>
        <CardDescription>{t("form.description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="adjustment-branch">{t("form.branch")}</label>
            <Select
              id="adjustment-branch"
              value={branchId}
              onChange={(event) => {
                setBranchId(event.target.value);
                setLocationId("");
              }}
            >
              <option value="">{t("form.selectBranch")}</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="adjustment-location">{t("form.location")}</label>
            <Select id="adjustment-location" value={locationId} onChange={(event) => setLocationId(event.target.value)}>
              <option value="">{t("form.unassigned")}</option>
              {availableLocations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.code} · {location.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="adjustment-item">{t("form.item")}</label>
            <Select id="adjustment-item" value={itemId} onChange={(event) => setItemId(event.target.value)}>
              <option value="">{t("form.selectItem")}</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.sku} · {getItemLabel(item, locale)}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="adjustment-quantity">{t("form.quantityDelta")}</label>
            <Input
              id="adjustment-quantity"
              type="number"
              step="0.001"
              value={quantityDelta}
              onChange={(event) => setQuantityDelta(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="adjustment-reason">{t("form.reason")}</label>
            <Input id="adjustment-reason" value={reason} onChange={(event) => setReason(event.target.value)} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="adjustment-notes">{t("form.notes")}</label>
            <Input id="adjustment-notes" value={notes} onChange={(event) => setNotes(event.target.value)} />
          </div>
        </div>

        {serverMessage ? <p className="text-sm text-[var(--danger)]">{common(`messages.${serverMessage}`)}</p> : null}

        <Button
          type="button"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => {
              setServerMessage(null);
              const result = await postInventoryAdjustmentAction({
                locale,
                tenantId,
                values: {
                  branchId,
                  locationId: locationId || null,
                  itemId,
                  quantityDelta: Number(quantityDelta),
                  reason,
                  notes,
                },
              });

              if (result?.status === "error") {
                setServerMessage(result.message);
                return;
              }

              setItemId("");
              setQuantityDelta("");
              setReason("");
              setNotes("");
            })
          }
        >
          {isPending ? t("form.submitting") : t("form.submit")}
        </Button>
      </CardContent>
    </Card>
  );
}
