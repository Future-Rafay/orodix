import type { PosDashboardLayoutRecord, PosTerminalRecord } from "@/features/pos/types";
import type { BranchSummary } from "@/features/tenant/types";
import type { InventoryLocationRecord } from "@/features/inventory/types";
import type { Locale } from "@/lib/i18n";
import { getTranslations } from "next-intl/server";

import { FormActions } from "@/components/layout/form-actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

type TerminalFormProps = {
  locale: Locale;
  terminal?: PosTerminalRecord | null;
  branches: BranchSummary[];
  locations: InventoryLocationRecord[];
  layouts: PosDashboardLayoutRecord[];
  action: (formData: FormData) => Promise<void>;
};

function boolConfig(config: Record<string, unknown> | undefined, path: string[], fallback: boolean) {
  let current: unknown = config;
  for (const segment of path) {
    if (!current || typeof current !== "object") return fallback;
    current = (current as Record<string, unknown>)[segment];
  }
  return typeof current === "boolean" ? current : fallback;
}

function stringConfig(config: Record<string, unknown> | undefined, path: string[], fallback: string) {
  let current: unknown = config;
  for (const segment of path) {
    if (!current || typeof current !== "object") return fallback;
    current = (current as Record<string, unknown>)[segment];
  }
  return typeof current === "string" ? current : fallback;
}

export async function TerminalForm({
  locale: _locale,
  terminal,
  branches,
  locations,
  layouts,
  action,
}: TerminalFormProps) {
  const t = await getTranslations("POS.terminalForm");
  const config = terminal?.config;
  const branchId = terminal?.branch_id ?? branches.find((branch) => branch.isDefault)?.id ?? branches[0]?.id ?? "";
  const assignedLayoutId = stringConfig(config, ["assignedLayoutId"], "");
  const receiptPrinterEnabled = boolConfig(config, ["receiptPrinter", "enabled"], false);
  const receiptPaperWidth = stringConfig(config, ["receiptPrinter", "paperWidth"], "80mm");
  const cashDrawerEnabled = boolConfig(config, ["cashDrawer", "enabled"], false);
  const openDrawerOnCashSale = boolConfig(config, ["cashDrawer", "openOnCashSale"], false);
  const barcodeScannerEnabled = boolConfig(config, ["barcodeScanner", "enabled"], true);

  return (
    <form action={action} className="space-y-6">
      {terminal ? <input type="hidden" name="terminalId" value={terminal.id} /> : null}
      <Card>
        <CardHeader>
          <CardTitle>{t("detailsTitle")}</CardTitle>
          <CardDescription>{t("detailsDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="name">{t("name")}</label>
            <Input id="name" name="name" required defaultValue={terminal?.name ?? ""} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="code">{t("code")}</label>
            <Input id="code" name="code" required defaultValue={terminal?.code ?? ""} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="branchId">{t("branch")}</label>
            <Select id="branchId" name="branchId" required defaultValue={branchId}>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.code} - {branch.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="defaultInventoryLocationId">{t("location")}</label>
            <Select
              id="defaultInventoryLocationId"
              name="defaultInventoryLocationId"
              defaultValue={terminal?.default_inventory_location_id ?? ""}
            >
              <option value="">{t("locationDefault")}</option>
              {locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.code} - {location.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="assignedLayoutId">{t("layout")}</label>
            <Select id="assignedLayoutId" name="assignedLayoutId" defaultValue={assignedLayoutId}>
              <option value="">{t("layoutDefault")}</option>
              {layouts.map((layout) => (
                <option key={layout.id} value={layout.id}>
                  {layout.name} ({t.has(`layoutStatus.${layout.status ?? "draft"}`) ? t(`layoutStatus.${layout.status ?? "draft"}`) : layout.status})
                </option>
              ))}
            </Select>
          </div>
          <div className="grid content-start gap-3 rounded-md border border-border p-4">
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
              <Checkbox name="requireOpenSession" defaultChecked={terminal?.require_open_session ?? true} />
              {t("requireOpenSession")}
            </label>
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
              <Checkbox name="isActive" defaultChecked={terminal?.is_active ?? true} />
              {t("active")}
            </label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("deviceTitle")}</CardTitle>
          <CardDescription>{t("deviceDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <label className="flex min-h-11 items-center gap-3 rounded-md border border-border p-4 text-sm font-medium">
            <Checkbox name="receiptPrinterEnabled" defaultChecked={receiptPrinterEnabled} />
            {t("receiptPrinter")}
          </label>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="receiptPaperWidth">{t("paperWidth")}</label>
            <Select id="receiptPaperWidth" name="receiptPaperWidth" defaultValue={receiptPaperWidth}>
              <option value="58mm">58mm</option>
              <option value="80mm">80mm</option>
            </Select>
          </div>
          <label className="flex min-h-11 items-center gap-3 rounded-md border border-border p-4 text-sm font-medium">
            <Checkbox name="cashDrawerEnabled" defaultChecked={cashDrawerEnabled} />
            {t("cashDrawer")}
          </label>
          <label className="flex min-h-11 items-center gap-3 rounded-md border border-border p-4 text-sm font-medium">
            <Checkbox name="openDrawerOnCashSale" defaultChecked={openDrawerOnCashSale} />
            {t("drawerOnCash")}
          </label>
          <label className="flex min-h-11 items-center gap-3 rounded-md border border-border p-4 text-sm font-medium">
            <Checkbox name="barcodeScannerEnabled" defaultChecked={barcodeScannerEnabled} />
            {t("scanner")}
          </label>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="scannerMode">{t("scannerMode")}</label>
            <Select id="scannerMode" name="scannerMode" defaultValue="keyboard_input">
              <option value="keyboard_input">{t("keyboardInput")}</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      <FormActions>
        <Button type="submit">{t("save")}</Button>
      </FormActions>
    </form>
  );
}
