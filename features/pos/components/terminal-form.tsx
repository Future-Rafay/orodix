import type { PosDashboardLayoutRecord, PosTerminalRecord } from "@/features/pos/types";
import type { BranchSummary } from "@/features/tenant/types";
import type { InventoryLocationRecord } from "@/features/inventory/types";
import type { Locale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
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

export function TerminalForm({
  locale: _locale,
  terminal,
  branches,
  locations,
  layouts,
  action,
}: TerminalFormProps) {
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
      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>Terminal details</CardTitle>
          <CardDescription>Assign the selling branch, inventory source, and register layout.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="name">Terminal name</label>
            <Input id="name" name="name" required defaultValue={terminal?.name ?? ""} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="code">Terminal code</label>
            <Input id="code" name="code" required defaultValue={terminal?.code ?? ""} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="branchId">Branch</label>
            <Select id="branchId" name="branchId" required defaultValue={branchId}>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.code} - {branch.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="defaultInventoryLocationId">Default inventory location</label>
            <Select
              id="defaultInventoryLocationId"
              name="defaultInventoryLocationId"
              defaultValue={terminal?.default_inventory_location_id ?? ""}
            >
              <option value="">Use branch default</option>
              {locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.code} - {location.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="assignedLayoutId">Assigned POS layout</label>
            <Select id="assignedLayoutId" name="assignedLayoutId" defaultValue={assignedLayoutId}>
              <option value="">Use published starter/default layout</option>
              {layouts.map((layout) => (
                <option key={layout.id} value={layout.id}>
                  {layout.name} ({layout.status ?? "draft"})
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-3 rounded-2xl bg-[var(--muted)] p-4">
            <label className="flex items-center gap-3 text-sm font-medium">
              <input type="checkbox" name="requireOpenSession" defaultChecked={terminal?.require_open_session ?? true} />
              Require open session
            </label>
            <label className="flex items-center gap-3 text-sm font-medium">
              <input type="checkbox" name="isActive" defaultChecked={terminal?.is_active ?? true} />
              Active
            </label>
          </div>
        </CardContent>
      </Card>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>Device config</CardTitle>
          <CardDescription>
            POS runs in the browser on desktop, tablet, and touchscreen. It can later be installed as a PWA or wrapped with a local hardware bridge.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <label className="flex items-center gap-3 rounded-2xl border border-[var(--border)] p-4 text-sm font-medium">
            <input type="checkbox" name="receiptPrinterEnabled" defaultChecked={receiptPrinterEnabled} />
            Receipt printer enabled
          </label>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="receiptPaperWidth">Receipt paper width</label>
            <Select id="receiptPaperWidth" name="receiptPaperWidth" defaultValue={receiptPaperWidth}>
              <option value="58mm">58mm</option>
              <option value="80mm">80mm</option>
            </Select>
          </div>
          <label className="flex items-center gap-3 rounded-2xl border border-[var(--border)] p-4 text-sm font-medium">
            <input type="checkbox" name="cashDrawerEnabled" defaultChecked={cashDrawerEnabled} />
            Cash drawer enabled
          </label>
          <label className="flex items-center gap-3 rounded-2xl border border-[var(--border)] p-4 text-sm font-medium">
            <input type="checkbox" name="openDrawerOnCashSale" defaultChecked={openDrawerOnCashSale} />
            Open drawer on cash sale
          </label>
          <label className="flex items-center gap-3 rounded-2xl border border-[var(--border)] p-4 text-sm font-medium">
            <input type="checkbox" name="barcodeScannerEnabled" defaultChecked={barcodeScannerEnabled} />
            Barcode scanner enabled
          </label>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="scannerMode">Scanner mode</label>
            <Select id="scannerMode" name="scannerMode" defaultValue="keyboard_input">
              <option value="keyboard_input">Keyboard input</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg">Save terminal</Button>
      </div>
    </form>
  );
}
