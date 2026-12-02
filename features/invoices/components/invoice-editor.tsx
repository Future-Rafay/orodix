"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";

import { FieldError } from "@/components/form/field-error";
import { StatusBadge } from "@/components/layout/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getItemInvoiceDescription } from "@/features/catalog/display";
import type { ItemRecord, TaxProfileRecord } from "@/features/catalog/types";
import { saveInvoiceDraftAction } from "@/features/invoices/actions/invoice-actions";
import { InvoiceItemSearch } from "@/features/invoices/components/invoice-item-search";
import { invoiceDraftSchema, type InvoiceDraftValues } from "@/features/invoices/schemas";
import { calculateInvoiceLine, calculateInvoiceSummary } from "@/features/invoices/server/calculations";
import type { InvoiceLineRecord, InvoiceRecord } from "@/features/invoices/types";
import type { CustomerGroupRecord, CustomerRecord, PaymentTermRecord } from "@/features/customers/types";
import { resolvePrice } from "@/features/pricing/resolver";
import type { BranchSummary } from "@/features/tenant/types";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { todayIn } from "@/lib/dates";

type InvoiceEditorProps = {
  tenantId: string;
  invoice?: InvoiceRecord | null;
  lines?: InvoiceLineRecord[];
  branches: BranchSummary[];
  customers: CustomerRecord[];
  customerGroups: CustomerGroupRecord[];
  items: ItemRecord[];
  taxProfiles: TaxProfileRecord[];
  paymentTerms: PaymentTermRecord[];
  customerItemPrices: Array<{
    customer_id: string;
    item_id: string;
    fixed_price: number | null;
    discount_percent: number | null;
  }>;
  customerGroupItemPrices: Array<{
    customer_group_id: string;
    item_id: string;
    fixed_price: number | null;
    discount_percent: number | null;
  }>;
};

function todayDate() {
  return todayIn();
}

function roundDays(dateValue: string, daysDue: number) {
  const issueDate = new Date(`${dateValue}T00:00:00.000Z`);
  issueDate.setUTCDate(issueDate.getUTCDate() + daysDue);
  return issueDate.toISOString().slice(0, 10);
}

export function InvoiceEditor({
  tenantId,
  invoice,
  lines,
  branches,
  customers,
  customerGroups,
  items,
  taxProfiles,
  paymentTerms,
  customerItemPrices,
  customerGroupItemPrices,
}: InvoiceEditorProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Invoices.editor");
  const common = useTranslations("Invoices.common");
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const currencyCode = invoice?.currency_code ?? "CHF";
  const selectedDraftStatus = invoice?.status === "draft" ? "draft" : null;
  const defaultPaymentTerm = paymentTerms.find((entry) => entry.is_default) ?? paymentTerms[0] ?? null;
  const defaultIssueDate = invoice?.issue_date ?? todayDate();

  const form = useForm<InvoiceDraftValues>({
    resolver: zodResolver(invoiceDraftSchema),
    defaultValues: {
      branchId: invoice?.branch_id ?? branches.find((entry) => entry.isDefault)?.id ?? "",
      customerId: invoice?.customer_id ?? "",
      issueDate: defaultIssueDate,
      dueDate: invoice?.due_date ?? roundDays(defaultIssueDate, Number(defaultPaymentTerm?.days_due ?? 0)),
      paymentTermsId: invoice?.payment_terms_id ?? defaultPaymentTerm?.id ?? "",
      locale: invoice?.document_locale ?? locale,
      currencyCode: invoice?.currency_code ?? "CHF",
      invoiceDiscountType: invoice?.invoice_discount_type ?? null,
      invoiceDiscountValue: Number(invoice?.invoice_discount_value ?? 0),
      referenceNumber: invoice?.reference_number ?? "",
      customerNote: invoice?.customer_note ?? "",
      internalNote: invoice?.internal_note ?? "",
      lines:
        lines?.map((line) => ({
          itemId: line.item_id,
          description: line.description,
          quantity: Number(line.quantity),
          unitSnapshot: line.unit_snapshot,
          unitPrice: Number(line.unit_price),
          manualUnitPrice: line.metadata?.price_source === "manual_override",
          discountType: line.discount_type,
          discountValue: Number(line.discount_value),
          taxProfileId: line.tax_profile_id,
        })) ?? [
          {
            itemId: null,
            description: "",
            quantity: 1,
            unitSnapshot: "",
            unitPrice: 0,
            discountType: "percent",
            discountValue: 0,
            taxProfileId: taxProfiles[0]?.id ?? "",
          },
        ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "lines",
  });

  const watchedLines = useWatch({ control: form.control, name: "lines" });
  const watchedCustomerId = useWatch({ control: form.control, name: "customerId" });
  const watchedPaymentTermsId = useWatch({ control: form.control, name: "paymentTermsId" });
  const watchedDocumentLocale = useWatch({ control: form.control, name: "locale" });
  const selectedCustomer = customers.find((entry) => entry.id === watchedCustomerId);
  const selectedCustomerGroup = customerGroups.find((entry) => entry.id === selectedCustomer?.customer_group_id);
  const selectedPaymentTerm =
    paymentTerms.find((entry) => entry.id === (watchedPaymentTermsId || selectedCustomer?.default_payment_terms_id)) ??
    defaultPaymentTerm;
  const currentLocale = watchedDocumentLocale ?? locale;

  const calculated = useMemo(() => {
    const sourceLines = watchedLines ?? [];
    const calcLines = sourceLines.map((line) => {
      const taxProfile = taxProfiles.find((entry) => entry.id === line.taxProfileId);
      const taxRate = Number(taxProfile?.rate_percent ?? 0);

      return calculateInvoiceLine({
        lineType: line.lineType ?? "item",
        itemId: line.itemId,
        description: line.description,
        quantity: Number(line.quantity || 0),
        unitSnapshot: line.unitSnapshot,
        unitPrice: Number(line.unitPrice || 0),
        manualUnitPrice: line.manualUnitPrice,
        discountType: line.discountType,
        discountValue: Number(line.discountValue || 0),
        manualDiscount: line.manualDiscount,
        taxProfileId: line.taxProfileId,
        taxRate,
        // Same mode as the server, which follows the tax profile (inclusive profiles must not add tax on top).
        taxMode: line.taxMode ?? taxProfile?.mode ?? "exclusive",
        sourceInventoryLocationId: line.sourceInventoryLocationId ?? null,
        metadata: line.metadata ?? {},
      });
    });

    return {
      lines: calcLines,
      summary: calculateInvoiceSummary({
        lines: calcLines,
        invoiceDiscountType: form.getValues("invoiceDiscountType") ?? null,
        invoiceDiscountValue: Number(form.getValues("invoiceDiscountValue") ?? 0),
        fees: Number(invoice?.fee_amount ?? 0),
        paid: Number(invoice?.paid_amount ?? 0),
      }),
    };
  }, [watchedLines, taxProfiles, invoice?.fee_amount, invoice?.paid_amount, form]);

  function applyCustomerDefaults(customerId: string) {
    const customer = customers.find((entry) => entry.id === customerId);
    if (!customer) return;

    form.setValue("locale", customer.preferred_locale, { shouldDirty: true });
    const term = paymentTerms.find((entry) => entry.id === customer.default_payment_terms_id) ?? defaultPaymentTerm;
    form.setValue("paymentTermsId", term?.id ?? "", { shouldDirty: true });
    const activeIssueDate = form.getValues("issueDate");

    if (term && activeIssueDate) {
      form.setValue("dueDate", roundDays(activeIssueDate, Number(term.days_due)), { shouldDirty: true });
    }
  }

  function applyItemSelection(index: number, item: ItemRecord | null) {
    form.setValue(`lines.${index}.itemId`, item?.id ?? null, { shouldDirty: true });

    if (!item) {
      return;
    }

    const pricing = resolvePrice({
      basePrice: Number(item.base_price),
      fixedPrices: [
        customerItemPrices.find((entry) => entry.customer_id === selectedCustomer?.id && entry.item_id === item.id)?.fixed_price != null
          ? {
              scope: "customer" as const,
              amount: Number(
                customerItemPrices.find((entry) => entry.customer_id === selectedCustomer?.id && entry.item_id === item.id)?.fixed_price,
              ),
            }
          : null,
        customerGroupItemPrices.find(
          (entry) => entry.customer_group_id === selectedCustomer?.customer_group_id && entry.item_id === item.id,
        )?.fixed_price != null
          ? {
              scope: "customer-group" as const,
              amount: Number(
                customerGroupItemPrices.find(
                  (entry) => entry.customer_group_id === selectedCustomer?.customer_group_id && entry.item_id === item.id,
                )?.fixed_price,
              ),
            }
          : null,
      ].filter((entry): entry is { scope: "customer" | "customer-group"; amount: number } => Boolean(entry)),
      discountRules: [
        customerItemPrices.find((entry) => entry.customer_id === selectedCustomer?.id && entry.item_id === item.id)?.discount_percent
          ? {
              scope: "customer" as const,
              type: "percent" as const,
              value: Number(
                customerItemPrices.find((entry) => entry.customer_id === selectedCustomer?.id && entry.item_id === item.id)?.discount_percent,
              ),
              priority: 0,
            }
          : null,
        customerGroupItemPrices.find(
          (entry) => entry.customer_group_id === selectedCustomer?.customer_group_id && entry.item_id === item.id,
        )?.discount_percent
          ? {
              scope: "customer-group" as const,
              type: "percent" as const,
              value: Number(
                customerGroupItemPrices.find(
                  (entry) => entry.customer_group_id === selectedCustomer?.customer_group_id && entry.item_id === item.id,
                )?.discount_percent,
              ),
              priority: 1,
            }
          : null,
        Number(selectedCustomer?.default_discount_percent ?? 0) > 0
          ? {
              scope: "customer" as const,
              type: "percent" as const,
              value: Number(selectedCustomer?.default_discount_percent ?? 0),
              priority: 10,
            }
          : null,
        Number(selectedCustomerGroup?.default_discount_percent ?? 0) > 0
          ? {
              scope: "customer-group" as const,
              type: "percent" as const,
              value: Number(selectedCustomerGroup?.default_discount_percent ?? 0),
              priority: 11,
            }
          : null,
      ].filter(
        (
          entry,
        ): entry is { scope: "customer" | "customer-group"; type: "percent"; value: number; priority: number } =>
          Boolean(entry),
      ),
    });

    form.setValue(
      `lines.${index}.description`,
      getItemInvoiceDescription(item, currentLocale),
      { shouldDirty: true },
    );
    form.setValue(`lines.${index}.unitSnapshot`, item.unit_of_measure, { shouldDirty: true });
    form.setValue(`lines.${index}.unitPrice`, Number(pricing.finalPrice), { shouldDirty: true });
    form.setValue(`lines.${index}.manualUnitPrice`, false, { shouldDirty: true });
    form.setValue(`lines.${index}.taxProfileId`, item.tax_profile_id, { shouldDirty: true });
  }

  function onSubmit(values: InvoiceDraftValues) {
    setServerMessage(null);

    startTransition(async () => {
      const result = await saveInvoiceDraftAction({
        locale,
        tenantId,
        invoiceId: invoice?.id,
        values,
      });

      if (result?.status === "error") {
        setServerMessage(result.message);
      }
    });
  }

  return (
    <form className="space-y-6" onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-white/70 bg-white/88 px-5 py-4">
        <div className="space-y-1">
          <div className="text-sm text-[var(--muted-foreground)]">{form.formState.isDirty ? t("dirtyState.dirty") : t("dirtyState.pristine")}</div>
          {selectedPaymentTerm ? (
            <div className="text-sm text-[var(--muted-foreground)]">
              {t("paymentTermsApplied", { name: selectedPaymentTerm.name, days: selectedPaymentTerm.days_due })}
            </div>
          ) : null}
        </div>
        {selectedDraftStatus ? <StatusBadge status="draft" label={t("statuses.draft")} /> : null}
      </div>

      {serverMessage ? (
        <p className="rounded-2xl border border-[var(--danger-soft)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">
          {common(`messages.${serverMessage}`)}
        </p>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_360px]">
        <div className="space-y-6">
          <Card className="border-white/70 bg-white/88">
            <CardHeader>
              <CardTitle>{t("sections.header.title")}</CardTitle>
              <CardDescription>{t("sections.header.description")}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5 lg:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="branchId">{t("branch")}</label>
                <Select id="branchId" {...form.register("branchId")}>
                  <option value="">{t("selectPlaceholder")}</option>
                  {branches.map((entry) => (
                    <option key={entry.id} value={entry.id}>{entry.name}</option>
                  ))}
                </Select>
                <FieldError message={form.formState.errors.branchId?.message} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="customerId">{t("customer")}</label>
                <Select
                  id="customerId"
                  {...form.register("customerId")}
                  onChange={(event) => {
                    form.setValue("customerId", event.target.value, { shouldDirty: true });
                    applyCustomerDefaults(event.target.value);
                  }}
                >
                  <option value="">{t("selectPlaceholder")}</option>
                  {customers.map((entry) => (
                    <option key={entry.id} value={entry.id}>{entry.display_name}</option>
                  ))}
                </Select>
                <FieldError message={form.formState.errors.customerId?.message} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="locale">{t("locale")}</label>
                <Select id="locale" {...form.register("locale")}>
                  <option value="en">{t("localeOptions.en")}</option>
                  <option value="de">{t("localeOptions.de")}</option>
                  <option value="fr">{t("localeOptions.fr")}</option>
                </Select>
                <FieldError message={form.formState.errors.locale?.message} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="issueDate">{t("issueDate")}</label>
                <Input
                  id="issueDate"
                  type="date"
                  {...form.register("issueDate")}
                  onChange={(event) => {
                    form.setValue("issueDate", event.target.value, { shouldDirty: true });
                    if (selectedPaymentTerm) {
                      form.setValue("dueDate", roundDays(event.target.value, Number(selectedPaymentTerm.days_due)), { shouldDirty: true });
                    }
                  }}
                />
                <FieldError message={form.formState.errors.issueDate?.message} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="dueDate">{t("dueDate")}</label>
                <Input id="dueDate" type="date" {...form.register("dueDate")} />
                <FieldError message={form.formState.errors.dueDate?.message} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="paymentTermsId">{t("paymentTerms")}</label>
                <Select
                  id="paymentTermsId"
                  {...form.register("paymentTermsId")}
                  onChange={(event) => {
                    form.setValue("paymentTermsId", event.target.value, { shouldDirty: true });
                    const term = paymentTerms.find((entry) => entry.id === event.target.value);
                    const activeIssueDate = form.getValues("issueDate");
                    if (term && activeIssueDate) {
                      form.setValue("dueDate", roundDays(activeIssueDate, Number(term.days_due)), { shouldDirty: true });
                    }
                  }}
                >
                  <option value="">{t("selectPlaceholder")}</option>
                  {paymentTerms.map((entry) => (
                    <option key={entry.id} value={entry.id}>{entry.name}</option>
                  ))}
                </Select>
                <FieldError message={form.formState.errors.paymentTermsId?.message} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="referenceNumber">{t("referenceNumber")}</label>
                <Input id="referenceNumber" {...form.register("referenceNumber")} />
                <FieldError message={form.formState.errors.referenceNumber?.message} />
              </div>
            </CardContent>
          </Card>

          <Card className="border-white/70 bg-white/88">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>{t("linesTitle")}</CardTitle>
                <CardDescription>{t("sections.lines.description")}</CardDescription>
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  append({
                    itemId: null,
                    description: "",
                    quantity: 1,
                    unitSnapshot: "",
                    unitPrice: 0,
                    discountType: "percent",
                    discountValue: 0,
                    taxProfileId: taxProfiles[0]?.id ?? "",
                  })
                }
              >
                {t("addLine")}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {fields.map((field, index) => (
                <Card key={field.id} className="border bg-[var(--muted)]">
                  <CardContent className="grid gap-4 p-4 lg:grid-cols-12">
                    <div className="flex items-center text-sm font-medium text-[var(--muted-foreground)] lg:col-span-1">
                      {index + 1}
                    </div>

                    <div className="space-y-2 lg:col-span-3">
                      <label className="text-sm font-medium">{t("line.item")}</label>
                      <InvoiceItemSearch
                        items={items}
                        locale={currentLocale}
                        placeholder={t("entitySearch.placeholder")}
                        selectedItemId={form.getValues(`lines.${index}.itemId`)}
                        onSelect={(item) => applyItemSelection(index, item)}
                      />
                      <FieldError message={form.formState.errors.lines?.[index]?.itemId?.message} />
                    </div>

                    <div className="space-y-2 lg:col-span-3">
                      <label className="text-sm font-medium">{t("line.description")}</label>
                      <Input {...form.register(`lines.${index}.description`)} />
                      <FieldError message={form.formState.errors.lines?.[index]?.description?.message} />
                    </div>

                    <div className="space-y-2 lg:col-span-1">
                      <label className="text-sm font-medium">{t("line.quantity")}</label>
                      <Input type="number" step="0.001" {...form.register(`lines.${index}.quantity`)} />
                      <FieldError message={form.formState.errors.lines?.[index]?.quantity?.message} />
                    </div>

                    <div className="space-y-2 lg:col-span-1">
                      <label className="text-sm font-medium">{t("line.unit")}</label>
                      <Input {...form.register(`lines.${index}.unitSnapshot`)} />
                      <FieldError message={form.formState.errors.lines?.[index]?.unitSnapshot?.message} />
                    </div>

                    <div className="space-y-2 lg:col-span-1">
                      <label className="text-sm font-medium">{t("line.unitPrice")}</label>
                      <Input
                        type="number"
                        step="0.01"
                        {...form.register(`lines.${index}.unitPrice`, {
                          // A typed price must survive saving; without this the server replaces it with the list price.
                          onChange: () => form.setValue(`lines.${index}.manualUnitPrice`, true, { shouldDirty: true }),
                        })}
                      />
                      <FieldError message={form.formState.errors.lines?.[index]?.unitPrice?.message} />
                    </div>

                    <div className="space-y-2 lg:col-span-1">
                      <label className="text-sm font-medium">{t("line.discountType")}</label>
                      <Select {...form.register(`lines.${index}.discountType`)}>
                        <option value="percent">{t("discountTypes.percent")}</option>
                        <option value="fixed">{t("discountTypes.fixed")}</option>
                      </Select>
                    </div>

                    <div className="space-y-2 lg:col-span-1">
                      <label className="text-sm font-medium">{t("line.discountValue")}</label>
                      <Input type="number" step="0.01" {...form.register(`lines.${index}.discountValue`)} />
                      <FieldError message={form.formState.errors.lines?.[index]?.discountValue?.message} />
                    </div>

                    <div className="space-y-2 lg:col-span-1">
                      <label className="text-sm font-medium">{t("line.taxProfile")}</label>
                      <Select {...form.register(`lines.${index}.taxProfileId`)}>
                        <option value="">{t("selectPlaceholder")}</option>
                        {taxProfiles.map((entry) => (
                          <option key={entry.id} value={entry.id}>{entry.name}</option>
                        ))}
                      </Select>
                      <FieldError message={form.formState.errors.lines?.[index]?.taxProfileId?.message} />
                    </div>

                    <div className="flex items-end justify-between gap-4 lg:col-span-12">
                      <div className="text-sm text-[var(--muted-foreground)]">
                        {t("line.lineTotal")}:{" "}
                        <span className="font-medium text-[var(--foreground)]">
                          {formatCurrency(calculated.lines[index]?.lineTotal ?? 0, currentLocale, currencyCode)}
                        </span>
                      </div>
                      <Button type="button" variant="ghost" onClick={() => remove(index)} disabled={fields.length <= 1}>
                        {t("removeLine")}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              <FieldError message={form.formState.errors.lines?.message} />
            </CardContent>
          </Card>

          <Card className="border-white/70 bg-white/88">
            <CardHeader>
              <CardTitle>{t("sections.notes.title")}</CardTitle>
              <CardDescription>{t("sections.notes.description")}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5">
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="customerNote">{t("customerNote")}</label>
                <Textarea id="customerNote" {...form.register("customerNote")} />
                <FieldError message={form.formState.errors.customerNote?.message} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="internalNote">{t("internalNote")}</label>
                <Textarea id="internalNote" {...form.register("internalNote")} />
                <FieldError message={form.formState.errors.internalNote?.message} />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="border-white/70 bg-white/88">
            <CardHeader>
              <CardTitle>{t("summaryTitle")}</CardTitle>
              <CardDescription>{t("provisionalTotals")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-sm"><span>{t("summary.subtotal")}</span><span className="font-medium">{formatCurrency(calculated.summary.subtotal, currentLocale, currencyCode)}</span></div>
              <div className="flex items-center justify-between text-sm"><span>{t("summary.discount")}</span><span className="font-medium">{formatCurrency(calculated.summary.discount, currentLocale, currencyCode)}</span></div>
              <div className="flex items-center justify-between text-sm"><span>{t("summary.tax")}</span><span className="font-medium">{formatCurrency(calculated.summary.tax, currentLocale, currencyCode)}</span></div>
              <div className="flex items-center justify-between text-sm"><span>{t("summary.fees")}</span><span className="font-medium">{formatCurrency(calculated.summary.fees, currentLocale, currencyCode)}</span></div>
              <div className="flex items-center justify-between border-t pt-3 text-sm"><span>{t("summary.total")}</span><span className="text-base font-semibold">{formatCurrency(calculated.summary.total, currentLocale, currencyCode)}</span></div>
              <div className="flex items-center justify-between text-sm"><span>{t("summary.paid")}</span><span className="font-medium">{formatCurrency(calculated.summary.paid, currentLocale, currencyCode)}</span></div>
              <div className="flex items-center justify-between text-sm"><span>{t("summary.balance")}</span><span className="font-medium">{formatCurrency(calculated.summary.balance, currentLocale, currencyCode)}</span></div>
            </CardContent>
          </Card>

          <Card className="border-white/70 bg-white/88">
            <CardHeader>
              <CardTitle>{t("sidebar.paymentSummaryTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-[var(--muted-foreground)]">
              <div className="flex items-center justify-between">
                <span>{t("summary.paid")}</span>
                <span className="font-medium text-[var(--foreground)]">{formatCurrency(Number(invoice?.paid_amount ?? 0), currentLocale, currencyCode)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>{t("summary.balance")}</span>
                <span className="font-medium text-[var(--foreground)]">{formatCurrency(calculated.summary.balance, currentLocale, currencyCode)}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-white/70 bg-white/88">
            <CardHeader>
              <CardTitle>{t("sidebar.metadataTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between"><span className="text-[var(--muted-foreground)]">{t("sidebar.createdLabel")}</span><span>{invoice?.created_at ? formatDate(invoice.created_at, currentLocale) : t("sidebar.notCreated")}</span></div>
              <div className="flex items-center justify-between"><span className="text-[var(--muted-foreground)]">{t("sidebar.updatedLabel")}</span><span>{invoice?.updated_at ? formatDate(invoice.updated_at, currentLocale) : t("sidebar.notUpdated")}</span></div>
              <div className="flex items-center justify-between"><span className="text-[var(--muted-foreground)]">{t("sidebar.issueStatusLabel")}</span><span>{invoice?.issued_at ? formatDate(invoice.issued_at, currentLocale) : t("sidebar.notIssued")}</span></div>
            </CardContent>
          </Card>

          <Card className="border-white/70 bg-white/88">
            <CardHeader>
              <CardTitle>{t("sidebar.localeTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-[var(--muted-foreground)]">
              <div className="flex items-center justify-between"><span>{t("sidebar.documentLocaleLabel")}</span><span className="font-medium text-[var(--foreground)]">{currentLocale.toUpperCase()}</span></div>
              <div className="flex items-center justify-between"><span>{t("sidebar.customerLocaleLabel")}</span><span className="font-medium text-[var(--foreground)]">{selectedCustomer?.preferred_locale?.toUpperCase() ?? "-"}</span></div>
              <div className="flex items-center justify-between"><span>{t("sidebar.paymentTermLabel")}</span><span className="font-medium text-[var(--foreground)]">{selectedPaymentTerm?.name ?? "-"}</span></div>
              <p>{t("sidebar.snapshotNote")}</p>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? t("saving") : t("save")}
        </Button>
        <span className="text-sm text-[var(--muted-foreground)]">{t("submitHint")}</span>
      </div>
    </form>
  );
}
