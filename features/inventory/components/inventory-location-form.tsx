"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { saveInventoryLocationAction } from "@/features/inventory/actions/inventory-actions";
import type { BranchSummary } from "@/features/tenant/types";
import type { Locale } from "@/lib/i18n";

type InventoryLocationFormProps = {
  tenantId: string;
  branches: BranchSummary[];
  defaultBranchId?: string | null;
};

export function InventoryLocationForm({ tenantId, branches, defaultBranchId }: InventoryLocationFormProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Inventory.locations");
  const common = useTranslations("Inventory.common");
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [branchId, setBranchId] = useState(defaultBranchId ?? branches[0]?.id ?? "");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [isDefault, setIsDefault] = useState(false);

  return (
    <Card className="border-white/70 bg-white/88">
      <CardHeader>
        <CardTitle>{t("form.title")}</CardTitle>
        <CardDescription>{t("form.description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-5">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="location-branch">{t("form.branch")}</label>
            <Select id="location-branch" value={branchId} onChange={(event) => setBranchId(event.target.value)}>
              <option value="">{t("form.selectBranch")}</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="location-code">{t("form.code")}</label>
            <Input id="location-code" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} />
          </div>
          <div className="space-y-2 xl:col-span-2">
            <label className="text-sm font-medium" htmlFor="location-name">{t("form.name")}</label>
            <Input id="location-name" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="location-description">{t("form.descriptionLabel")}</label>
            <Input id="location-description" value={description} onChange={(event) => setDescription(event.target.value)} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-sm">
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={isActive} onChange={(event) => setIsActive(event.target.checked)} />
            <span>{t("form.active")}</span>
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={isDefault} onChange={(event) => setIsDefault(event.target.checked)} />
            <span>{t("form.default")}</span>
          </label>
        </div>

        {serverMessage ? <p className="text-sm text-[var(--danger)]">{common(`messages.${serverMessage}`)}</p> : null}

        <Button
          type="button"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => {
              setServerMessage(null);
              const result = await saveInventoryLocationAction({
                locale,
                tenantId,
                values: {
                  branchId,
                  code,
                  name,
                  description,
                  isActive,
                  isDefault,
                },
              });

              if (result?.status === "error") {
                setServerMessage(result.message);
                return;
              }

              setCode("");
              setName("");
              setDescription("");
              setIsActive(true);
              setIsDefault(false);
            })
          }
        >
          {isPending ? t("form.submitting") : t("form.submit")}
        </Button>
      </CardContent>
    </Card>
  );
}
