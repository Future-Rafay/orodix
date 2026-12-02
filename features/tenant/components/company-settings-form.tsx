"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";

import { FieldError } from "@/components/form/field-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { PaymentTermRecord } from "@/features/customers/types";
import { saveCompanySettingsAction } from "@/features/tenant/actions/settings-actions";
import { companySettingsSchema, type CompanySettingsValues } from "@/features/tenant/schemas";
import { TenantLogoUpload } from "@/features/tenant/components/tenant-logo-upload";
import type { TenantSettingsRecord } from "@/features/tenant/types";
import type { Locale } from "@/lib/i18n";

type CompanySettingsFormProps = {
  tenantId: string;
  settings: TenantSettingsRecord;
  paymentTerms: PaymentTermRecord[];
  logoUrl?: string | null;
};

export function CompanySettingsForm({ tenantId, settings, paymentTerms, logoUrl }: CompanySettingsFormProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Settings.company");
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saved">("idle");
  const [isPending, startTransition] = useTransition();

  const form = useForm<CompanySettingsValues>({
    resolver: zodResolver(companySettingsSchema),
    defaultValues: {
      displayName: settings.name ?? "",
      legalName: settings.legal_name ?? settings.name ?? "",
      taxNumber: settings.tax_number ?? "",
      registrationNumber: settings.registration_number ?? "",
      email: settings.email ?? "",
      phone: settings.phone ?? "",
      website: settings.website ?? "",
      defaultCurrency: settings.default_currency ?? "CHF",
      timezone: settings.timezone ?? "Europe/Zurich",
      defaultLocale: (settings.default_locale as "en" | "de" | "fr") ?? "en",
      addressLine1: settings.address_line1 ?? "",
      addressLine2: settings.address_line2 ?? "",
      city: settings.city ?? "",
      postalCode: settings.postal_code ?? "",
      country: settings.country ?? "",
      invoiceTermsDefault: settings.invoice_terms_default ?? "",
      defaultPaymentTermId: settings.default_payment_terms_id ?? null,
      paymentInstructions: settings.payment_instructions ?? "",
      logoPath: settings.logo_path ?? "",
    },
  });
  const defaultPaymentTermId = useWatch({ control: form.control, name: "defaultPaymentTermId" });
  const logoPath = useWatch({ control: form.control, name: "logoPath" });

  function onSubmit(values: CompanySettingsValues) {
    setServerMessage(null);
    setSaveState("idle");

    startTransition(async () => {
      const result = await saveCompanySettingsAction({
        locale,
        tenantId,
        values,
      });

      if (result?.status === "error") {
        setServerMessage(result.message);
        return;
      }

      setSaveState("saved");
    });
  }

  return (
    <form className="space-y-6" onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("identity.title")}</CardTitle>
          <CardDescription>{t("identity.description")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="displayName">{t("fields.displayName")}</label>
            <Input id="displayName" {...form.register("displayName")} />
            <FieldError message={form.formState.errors.displayName?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="legalName">{t("fields.legalName")}</label>
            <Input id="legalName" {...form.register("legalName")} />
            <FieldError message={form.formState.errors.legalName?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="taxNumber">{t("fields.taxNumber")}</label>
            <Input id="taxNumber" {...form.register("taxNumber")} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="registrationNumber">{t("fields.registrationNumber")}</label>
            <Input id="registrationNumber" {...form.register("registrationNumber")} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="email">{t("fields.email")}</label>
            <Input id="email" type="email" {...form.register("email")} />
            <FieldError message={form.formState.errors.email?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="phone">{t("fields.phone")}</label>
            <Input id="phone" {...form.register("phone")} />
            <FieldError message={form.formState.errors.phone?.message} />
          </div>
          <div className="space-y-2 lg:col-span-2">
            <label className="text-sm font-medium" htmlFor="website">{t("fields.website")}</label>
            <Input id="website" placeholder="https://example.com" {...form.register("website")} />
            <FieldError message={form.formState.errors.website?.message} />
          </div>
        </CardContent>
      </Card>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("address.title")}</CardTitle>
          <CardDescription>{t("address.description")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-2 lg:col-span-2">
            <label className="text-sm font-medium" htmlFor="addressLine1">{t("fields.addressLine1")}</label>
            <Input id="addressLine1" {...form.register("addressLine1")} />
            <FieldError message={form.formState.errors.addressLine1?.message} />
          </div>
          <div className="space-y-2 lg:col-span-2">
            <label className="text-sm font-medium" htmlFor="addressLine2">{t("fields.addressLine2")}</label>
            <Input id="addressLine2" {...form.register("addressLine2")} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="city">{t("fields.city")}</label>
            <Input id="city" {...form.register("city")} />
            <FieldError message={form.formState.errors.city?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="postalCode">{t("fields.postalCode")}</label>
            <Input id="postalCode" {...form.register("postalCode")} />
            <FieldError message={form.formState.errors.postalCode?.message} />
          </div>
          <div className="space-y-2 lg:col-span-2">
            <label className="text-sm font-medium" htmlFor="country">{t("fields.country")}</label>
            <Input id="country" {...form.register("country")} />
            <FieldError message={form.formState.errors.country?.message} />
          </div>
        </CardContent>
      </Card>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("localization.title")}</CardTitle>
          <CardDescription>{t("localization.description")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="defaultCurrency">{t("fields.defaultCurrency")}</label>
            <Input id="defaultCurrency" {...form.register("defaultCurrency")} />
            <FieldError message={form.formState.errors.defaultCurrency?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="timezone">{t("fields.timezone")}</label>
            <Input id="timezone" {...form.register("timezone")} />
            <FieldError message={form.formState.errors.timezone?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="defaultLocale">{t("fields.defaultLocale")}</label>
            <Select id="defaultLocale" {...form.register("defaultLocale")}>
              <option value="en">EN</option>
              <option value="de">DE</option>
              <option value="fr">FR</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("invoiceDefaults.title")}</CardTitle>
          <CardDescription>{t("invoiceDefaults.description")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="defaultPaymentTermId">{t("fields.defaultPaymentTerm")}</label>
            <Select
              id="defaultPaymentTermId"
              value={defaultPaymentTermId ?? ""}
              onChange={(event) => {
                form.setValue("defaultPaymentTermId", event.target.value || null, { shouldDirty: true });
              }}
            >
              <option value="">{t("fields.defaultPaymentTermPlaceholder")}</option>
              {paymentTerms.map((term) => (
                <option key={term.id} value={term.id}>
                  {term.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2 lg:col-span-2">
            <label className="text-sm font-medium" htmlFor="invoiceTermsDefault">{t("fields.invoiceTermsDefault")}</label>
            <Textarea id="invoiceTermsDefault" {...form.register("invoiceTermsDefault")} />
          </div>
          <div className="space-y-2 lg:col-span-2">
            <label className="text-sm font-medium" htmlFor="paymentInstructions">{t("fields.paymentInstructions")}</label>
            <Textarea id="paymentInstructions" {...form.register("paymentInstructions")} />
          </div>
        </CardContent>
      </Card>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("branding.title")}</CardTitle>
          <CardDescription>{t("branding.description")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <TenantLogoUpload
            value={logoPath ?? ""}
            signedUrl={logoUrl}
            onChange={(path) => form.setValue("logoPath", path, { shouldDirty: true })}
          />
          <FieldError message={form.formState.errors.logoPath?.message} />
        </CardContent>
      </Card>

      {serverMessage ? (
        <p className="rounded-2xl border border-[var(--danger-soft)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">
          {t(`messages.${serverMessage}`)}
        </p>
      ) : null}
      {saveState === "saved" ? (
        <p className="rounded-2xl border border-[var(--success-soft)] bg-[var(--success-soft)] px-4 py-3 text-sm text-[var(--success)]">
          {t("messages.saved")}
        </p>
      ) : null}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? t("actions.saving") : t("actions.save")}
        </Button>
      </div>
    </form>
  );
}
