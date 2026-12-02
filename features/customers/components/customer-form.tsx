"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";

import { FieldError } from "@/components/form/field-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { saveCustomerAction } from "@/features/customers/actions/customer-actions";
import { customerSchema, type CustomerFormValues } from "@/features/customers/schemas";
import type { CustomerGroupRecord, CustomerRecord, PaymentTermRecord } from "@/features/customers/types";
import type { Locale } from "@/lib/i18n";

type CustomerFormProps = {
  tenantId: string;
  customer?: CustomerRecord | null;
  customerGroups: CustomerGroupRecord[];
  paymentTerms: PaymentTermRecord[];
};

const addressKeys = ["company", "contactName", "line1", "line2", "postalCode", "city", "region", "country"] as const;

export function CustomerForm({ tenantId, customer, customerGroups, paymentTerms }: CustomerFormProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Customers.form");
  const common = useTranslations("Customers.common");
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      customerCode: customer?.customer_code ?? "",
      displayName: customer?.display_name ?? "",
      legalName: customer?.legal_name ?? "",
      email: customer?.email ?? "",
      phone: customer?.phone ?? "",
      taxNumber: customer?.tax_number ?? "",
      customerGroupId: customer?.customer_group_id ?? "",
      defaultPaymentTermId: customer?.default_payment_terms_id ?? "",
      defaultDiscountPercent: customer?.default_discount_percent ?? 0,
      reminderFeeOverride: customer?.reminder_fee_override ?? undefined,
      remindersDisabled: customer?.reminders_disabled ?? false,
      preferredLocale: customer?.preferred_locale ?? locale,
      isActive: customer?.is_active ?? true,
      marketingConsent: Boolean(customer?.marketing_consent_at) && !customer?.marketing_opt_out_at,
      billingAddress: customer?.billing_address ?? {
        company: "",
        contactName: "",
        line1: "",
        line2: "",
        postalCode: "",
        city: "",
        region: "",
        country: "",
      },
      shippingAddress: customer?.shipping_address ?? {
        company: "",
        contactName: "",
        line1: "",
        line2: "",
        postalCode: "",
        city: "",
        region: "",
        country: "",
      },
    },
  });

  const remindersDisabledValue = useWatch({ control: form.control, name: "remindersDisabled" });
  const isActiveValue = useWatch({ control: form.control, name: "isActive" });
  const marketingConsentValue = useWatch({ control: form.control, name: "marketingConsent" });
  const optedOutAt = customer?.marketing_opt_out_at ?? null;
  const isDirty = form.formState.isDirty;

  function onSubmit(values: CustomerFormValues) {
    setServerMessage(null);

    startTransition(async () => {
      const result = await saveCustomerAction({
        locale,
        tenantId,
        customerId: customer?.id,
        values,
      });

      if (result?.status === "error") {
        setServerMessage(result.message);
      }
    });
  }

  return (
    <form className="space-y-6" onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <div className="rounded-[24px] border border-white/70 bg-white/88 px-5 py-4 text-sm text-[var(--muted-foreground)]">
        {isDirty ? t("dirtyState.dirty") : t("dirtyState.pristine")}
      </div>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("sections.profile.title")}</CardTitle>
          <CardDescription>{t("sections.profile.description")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 xl:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="customerCode">{t("customerCode")}</label>
            <Input id="customerCode" {...form.register("customerCode")} />
            <FieldError message={form.formState.errors.customerCode?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="displayName">{t("displayName")}</label>
            <Input id="displayName" {...form.register("displayName")} />
            <FieldError message={form.formState.errors.displayName?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="legalName">{t("legalName")}</label>
            <Input id="legalName" {...form.register("legalName")} />
            <FieldError message={form.formState.errors.legalName?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="taxNumber">{t("taxNumber")}</label>
            <Input id="taxNumber" {...form.register("taxNumber")} />
            <FieldError message={form.formState.errors.taxNumber?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="email">{t("email")}</label>
            <Input id="email" type="email" {...form.register("email")} />
            <FieldError message={form.formState.errors.email?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="phone">{t("phone")}</label>
            <Input id="phone" {...form.register("phone")} />
            <FieldError message={form.formState.errors.phone?.message} />
          </div>
        </CardContent>
      </Card>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("sections.defaults.title")}</CardTitle>
          <CardDescription>{t("sections.defaults.description")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 xl:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="customerGroupId">{t("customerGroup")}</label>
            <Select id="customerGroupId" {...form.register("customerGroupId")}>
              <option value="">{t("selectPlaceholder")}</option>
              {customerGroups.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </Select>
            <FieldError message={form.formState.errors.customerGroupId?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="defaultPaymentTermId">{t("defaultPaymentTerm")}</label>
            <Select id="defaultPaymentTermId" {...form.register("defaultPaymentTermId")}>
              <option value="">{t("selectPlaceholder")}</option>
              {paymentTerms.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </Select>
            <FieldError message={form.formState.errors.defaultPaymentTermId?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="defaultDiscountPercent">{t("defaultDiscountPercent")}</label>
            <Input id="defaultDiscountPercent" type="number" step="0.01" {...form.register("defaultDiscountPercent")} />
            <FieldError message={form.formState.errors.defaultDiscountPercent?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="reminderFeeOverride">{t("reminderFeeOverride")}</label>
            <Input id="reminderFeeOverride" type="number" step="0.01" {...form.register("reminderFeeOverride")} />
            <FieldError message={form.formState.errors.reminderFeeOverride?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="preferredLocale">{t("preferredLocale")}</label>
            <Select id="preferredLocale" {...form.register("preferredLocale")}>
              <option value="en">{t("localeOptions.en")}</option>
              <option value="de">{t("localeOptions.de")}</option>
              <option value="fr">{t("localeOptions.fr")}</option>
            </Select>
            <FieldError message={form.formState.errors.preferredLocale?.message} />
          </div>
          <div className="space-y-3 xl:col-span-2">
            <label className="flex items-center gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3 text-sm">
              <Checkbox checked={remindersDisabledValue} onChange={(event) => form.setValue("remindersDisabled", event.target.checked, { shouldDirty: true })} />
              {t("remindersDisabled")}
            </label>
            <label className="flex items-center gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3 text-sm">
              <Checkbox checked={isActiveValue} onChange={(event) => form.setValue("isActive", event.target.checked, { shouldDirty: true })} />
              {t("isActive")}
            </label>
            <label className="flex items-start gap-3 rounded-2xl border bg-[var(--muted)] px-4 py-3 text-sm">
              <Checkbox
                checked={Boolean(marketingConsentValue)}
                disabled={Boolean(optedOutAt)}
                onChange={(event) => form.setValue("marketingConsent", event.target.checked, { shouldDirty: true })}
              />
              <span>
                {t("marketingConsent")}
                <span className="mt-1 block text-xs text-[var(--muted-foreground)]">
                  {optedOutAt ? t("marketingOptedOut", { date: new Date(optedOutAt).toLocaleDateString(locale) }) : t("marketingConsentHint")}
                </span>
              </span>
            </label>
          </div>
        </CardContent>
      </Card>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("billingAddress.title")}</CardTitle>
          <CardDescription>{t("billingAddress.description")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 xl:grid-cols-2">
          {addressKeys.map((key) => (
            <div key={`billing-${key}`} className="space-y-2">
              <label className="text-sm font-medium" htmlFor={`billing-${key}`}>{t(`addressFields.${key}`)}</label>
              <Input id={`billing-${key}`} {...form.register(`billingAddress.${key}`)} />
              <FieldError message={form.formState.errors.billingAddress?.[key]?.message} />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("shippingAddress.title")}</CardTitle>
          <CardDescription>{t("shippingAddress.description")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 xl:grid-cols-2">
          {addressKeys.map((key) => (
            <div key={`shipping-${key}`} className="space-y-2">
              <label className="text-sm font-medium" htmlFor={`shipping-${key}`}>{t(`addressFields.${key}`)}</label>
              <Input id={`shipping-${key}`} {...form.register(`shippingAddress.${key}`)} />
              <FieldError message={form.formState.errors.shippingAddress?.[key]?.message} />
            </div>
          ))}
        </CardContent>
      </Card>

      {serverMessage ? (
        <p className="rounded-2xl border border-[var(--danger-soft)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">
          {common(`messages.${serverMessage}`)}
        </p>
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
