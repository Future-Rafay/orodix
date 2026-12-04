"use client";

import { MoreHorizontal, Pencil, Plus, Receipt, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { DataTable, TableSkeleton, type DataTableColumn } from "@/components/layout/data-table";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { FormActions } from "@/components/layout/form-actions";
import { FormSection } from "@/components/layout/form-section";
import { PageHeader } from "@/components/layout/page-header";
import { Pagination } from "@/components/layout/pagination";
import { StatCard } from "@/components/layout/stat-card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// Brand is teal (globals.css). Others are previews only, applied to :root so the whole shell shows them.
const accents = [
  { name: "Teal (brand)", value: "oklch(0.5 0.1 195)" },
  { name: "Ink blue", value: "oklch(0.48 0.17 262)" },
  { name: "Violet", value: "oklch(0.48 0.19 290)" },
  { name: "Graphite", value: "oklch(0.3 0.015 262)" },
];

const swatches = [
  "background", "card", "muted", "border", "border-strong", "foreground", "muted-foreground",
  "primary", "accent", "info", "info-soft", "success", "success-soft", "warning", "warning-soft", "danger", "danger-soft",
];

const rows = [
  { number: "INV-2026-0142", customer: "Bäckerei Müller AG", amount: "1’240.50", status: "paid" },
  { number: "INV-2026-0143", customer: "Café du Lac Sàrl", amount: "86.00", status: "overdue" },
  { number: "—", customer: "Alpine Retail Group", amount: "312.75", status: "draft" },
] as const;

const statusBadge = {
  paid: <Badge variant="success">Paid</Badge>,
  overdue: <Badge variant="warning">Overdue</Badge>,
  draft: <Badge variant="soft">Draft</Badge>,
};

type Row = (typeof rows)[number];

function RowMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label="More actions"><MoreHorizontal /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem><Pencil />Edit</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive"><Trash2 />Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const columns: Array<DataTableColumn<Row>> = [
  { key: "number", header: "Number", cell: (row) => row.number, mobile: "title", className: "font-medium" },
  { key: "customer", header: "Customer", cell: (row) => row.customer },
  { key: "amount", header: "Amount (CHF)", cell: (row) => row.amount, align: "right" },
  { key: "status", header: "Status", cell: (row) => statusBadge[row.status], mobile: "badge" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">{title}</h2>
      {children}
    </section>
  );
}

export function UiKitchenSink() {
  const [accent, setAccent] = useState<string | null>(null);

  useEffect(() => {
    if (!accent) return;
    const root = document.documentElement;
    root.style.setProperty("--brand", accent);
    return () => {
      root.style.removeProperty("--brand");
    };
  }, [accent]);

  return (
    <div className="space-y-10 pb-16">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Design system</h1>
        <p className="text-sm text-muted-foreground">Development only. Every primitive on the current tokens.</p>
      </div>

      <Section title="Brand accent (preview)">
        <div className="flex flex-wrap gap-2">
          {accents.map((option) => (
            <Button
              key={option.name}
              variant={(accent ?? accents[0].value) === option.value ? "default" : "outline"}
              size="sm"
              onClick={() => setAccent(option.value)}
            >
              <span className="size-3 rounded-full border border-border" style={{ background: option.value }} />
              {option.name}
            </Button>
          ))}
        </div>
      </Section>

      <Section title="Color tokens">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-8">
          {swatches.map((token) => (
            <div key={token} className="space-y-1.5">
              <div className="h-12 rounded-md border border-border" style={{ background: `var(--${token})` }} />
              <p className="truncate font-mono text-xs text-muted-foreground">{token}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Typography">
        <Card>
          <CardContent className="space-y-3 pt-5">
            <p className="text-2xl font-semibold tracking-tight">Page title · Rechnungen · Factures</p>
            <p className="text-lg font-semibold">Section title</p>
            <p className="text-sm">Body text for forms, tables and descriptions. Ä Ö Ü é è à ç ß</p>
            <p className="text-sm text-muted-foreground">Muted helper text explains what to do next.</p>
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Caption / column header</p>
            <p className="numeric-cell w-40">CHF 12’480.00</p>
          </CardContent>
        </Card>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-2">
          <Button><Plus />New invoice</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="link">Link</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
          <Button size="icon" variant="outline" aria-label="Edit"><Pencil /></Button>
          <Button disabled>Disabled</Button>
        </div>
        <Separator />
        <p className="text-xs text-muted-foreground">Destructive actions stay apart from routine ones and always confirm:</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="destructive-outline"><Trash2 />Delete</Button>
          <Button variant="destructive">Void invoice</Button>
        </div>
      </Section>

      <Section title="Badges">
        <div className="flex flex-wrap gap-2">
          <Badge variant="soft">Draft</Badge>
          <Badge variant="info">Issued</Badge>
          <Badge variant="success">Paid</Badge>
          <Badge variant="warning">Overdue</Badge>
          <Badge variant="danger">Void</Badge>
          <Badge variant="default">New</Badge>
        </div>
      </Section>

      <Section title="Form controls">
        <Card>
          <CardContent className="grid gap-4 pt-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ks-name">Customer name</Label>
              <Input id="ks-name" placeholder="e.g. Bäckerei Müller AG" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ks-terms">Payment terms</Label>
              <Select id="ks-terms" defaultValue="30">
                <option value="10">10 days</option>
                <option value="30">30 days net</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ks-invalid">Email (invalid)</Label>
              <Input id="ks-invalid" aria-invalid defaultValue="not-an-email" />
              <p className="text-sm text-danger">Enter a valid email address.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ks-disabled">Disabled</Label>
              <Input id="ks-disabled" disabled defaultValue="INV-2026-0142" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="ks-notes">Notes</Label>
              <Textarea id="ks-notes" placeholder="Shown on the invoice" />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox defaultChecked /> Send a copy to my email
            </label>
          </CardContent>
        </Card>
      </Section>

      <Section title="Card">
        <div className="grid gap-4 md:grid-cols-3">
          {["Open receivables", "Issued this month", "Low stock items"].map((label, index) => (
            <Card key={label}>
              <CardHeader>
                <CardDescription>{label}</CardDescription>
                <CardTitle className="numeric-cell text-left text-2xl">{["CHF 18’240", "42", "7"][index]}</CardTitle>
              </CardHeader>
            </Card>
          ))}
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Card with footer</CardTitle>
            <CardDescription>Used for settings sections.</CardDescription>
          </CardHeader>
          <CardContent className="text-sm">Content</CardContent>
          <CardFooter className="justify-end">
            <Button variant="outline">Cancel</Button>
            <Button>Save</Button>
          </CardFooter>
        </Card>
      </Section>

      <Section title="Table">
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Number</TableHeaderCell>
                <TableHeaderCell>Customer</TableHeaderCell>
                <TableHeaderCell className="text-right">Amount</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell className="w-12"><span className="sr-only">Actions</span></TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.customer}>
                  <TableCell className="font-medium">{row.number}</TableCell>
                  <TableCell>{row.customer}</TableCell>
                  <TableCell className="numeric-cell">{row.amount}</TableCell>
                  <TableCell>{statusBadge[row.status]}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="icon-sm" variant="ghost" aria-label="More actions"><MoreHorizontal /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem><Pencil />Edit</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive"><Trash2 />Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrapper>
      </Section>

      <Section title="Overlays">
        <div className="flex flex-wrap gap-2">
          <Dialog>
            <DialogTrigger asChild><Button variant="outline">Dialog</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Send invoice</DialogTitle>
                <DialogDescription>The customer receives a PDF in their language.</DialogDescription>
              </DialogHeader>
              <Input defaultValue="buchhaltung@mueller.ch" />
              <DialogFooter>
                <Button variant="outline">Cancel</Button>
                <Button>Send</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <AlertDialog>
            <AlertDialogTrigger asChild><Button variant="destructive-outline">Alert dialog</Button></AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this campaign?</AlertDialogTitle>
                <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction>Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <Sheet>
            <SheetTrigger asChild><Button variant="outline">Sheet</Button></SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Filters</SheetTitle>
                <SheetDescription>Narrow the list.</SheetDescription>
              </SheetHeader>
            </SheetContent>
          </Sheet>

          <Popover>
            <PopoverTrigger asChild><Button variant="outline">Popover</Button></PopoverTrigger>
            <PopoverContent className="text-sm">Quick filter content.</PopoverContent>
          </Popover>

          <Tooltip>
            <TooltipTrigger asChild><Button variant="outline">Tooltip</Button></TooltipTrigger>
            <TooltipContent>Supplementary hint</TooltipContent>
          </Tooltip>
        </div>
      </Section>

      <Section title="Tabs">
        <Tabs defaultValue="lines">
          <TabsList>
            <TabsTrigger value="lines">Lines</TabsTrigger>
            <TabsTrigger value="payments">Payments</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>
          <TabsContent value="lines" className="text-sm text-muted-foreground">Invoice lines</TabsContent>
          <TabsContent value="payments" className="text-sm text-muted-foreground">Payments</TabsContent>
          <TabsContent value="history" className="text-sm text-muted-foreground">History</TabsContent>
        </Tabs>
      </Section>

      <Section title="Template: page header">
        <Card>
          <CardContent className="pt-5">
            <PageHeader
              back={{ href: "#", label: "Invoices" }}
              title="INV-2026-0142"
              meta={<Badge variant="warning">Overdue</Badge>}
              description="Bäckerei Müller AG · issued 3 Nov 2026 · due 3 Dec 2026"
              action={
                <>
                  <Button variant="outline">Print</Button>
                  <Button>Record payment</Button>
                </>
              }
            />
          </CardContent>
        </Card>
      </Section>

      <Section title="Template: list (filter bar + responsive table + pagination)">
        <DataTableToolbar
          placeholder="Search number or reference"
          submitLabel="Apply filters"
          resetHref="#"
          resetLabel="Reset"
          summary="3 invoices"
          filters={
            <>
              <Select defaultValue=""><option value="">All statuses</option></Select>
              <Select defaultValue=""><option value="">All branches</option></Select>
              <Select defaultValue=""><option value="">All customers</option></Select>
              <Input type="date" />
            </>
          }
        />
        <DataTable
          columns={columns}
          data={[...rows]}
          rowKey={(row) => row.customer}
          rowActions={() => <RowMenu />}
          footer={<Pagination page={2} pageSize={25} total={142} hrefFor={(page) => `?page=${page}`} />}
        />
        <p className="text-xs text-muted-foreground">Below 768px the table turns into cards: title, status badge, label/value fields.</p>
      </Section>

      <Section title="Empty, loading and error states">
        <EmptyState
          icon={<Receipt />}
          title="No invoices yet"
          description="Create your first invoice; it stays a draft until you issue it."
          action={<Button><Plus />New invoice</Button>}
        />
        <TableSkeleton columns={4} rows={3} />
      </Section>

      <Section title="Template: stat cards (dashboard, reports)">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Open receivables" value="CHF 18’240.00" hint="12 invoices" />
          <StatCard label="Overdue" value="CHF 494.12" hint="2 invoices past due" tone="warning" />
          <StatCard label="Paid this month" value="CHF 1’072.38" hint="+8% vs last month" tone="success" />
          <StatCard label="Low stock" value="7" hint="Below reorder level" tone="danger" />
        </div>
      </Section>

      <Section title="Template: editor / settings (form sections + sticky actions)">
        <div className="space-y-4">
          <FormSection title="Company details" description="Printed on invoices and shown to customers.">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="ks-legal">Legal name</Label><Input id="ks-legal" defaultValue="Alhamd Battery Service" /></div>
              <div className="space-y-2"><Label htmlFor="ks-vat">VAT number</Label><Input id="ks-vat" placeholder="CHE-123.456.789 MWST" /></div>
            </div>
          </FormSection>
          <FormSection tone="danger" title="Danger zone" description="Separated from routine settings on purpose.">
            <Button variant="destructive-outline" className="w-fit"><Trash2 />Delete branch</Button>
          </FormSection>
          <FormActions status="Unsaved changes">
            <Button variant="ghost">Cancel</Button>
            <Button variant="outline">Save draft</Button>
            <Button>Save</Button>
          </FormActions>
        </div>
      </Section>

      <Section title="Loading">
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-10 w-1/2" />
        </div>
      </Section>
    </div>
  );
}
