"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { completeOnboardingAction } from "@/features/tenant/actions/onboarding-actions";
import { onboardingSchema, type OnboardingValues } from "@/features/tenant/schemas";
import type { Locale } from "@/lib/i18n";
import { FieldError } from "@/components/form/field-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

type OnboardingFormProps = {
  initialValues?: Partial<OnboardingValues>;
};

export function OnboardingForm({ initialValues }: OnboardingFormProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Onboarding.form");
  const common = useTranslations("Auth.common");
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function resolveMessage(message: string) {
    try {
      return common(`messages.${message}`);
    } catch {
      return message;
    }
  }

  const form = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      companyName: initialValues?.companyName ?? "",
      country: initialValues?.country ?? "",
      defaultCurrency: initialValues?.defaultCurrency ?? "CHF",
      defaultLocale: initialValues?.defaultLocale ?? locale,
      branchName: initialValues?.branchName ?? "",
    },
  });

  function onSubmit(values: OnboardingValues) {
    setServerMessage(null);

    startTransition(async () => {
      const result = await completeOnboardingAction({ locale, values });
      if (result?.status === "error") {
        setServerMessage(result.message);
      }
    });
  }

  return (
    <Card className="border-white/70 bg-white/88">
      <CardContent className="space-y-5 p-6">
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="companyName">
              {t("companyName")}
            </label>
            <Input id="companyName" autoComplete="organization" {...form.register("companyName")} />
            <FieldError message={form.formState.errors.companyName?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="branchName">
              {t("branchName")}
            </label>
            <Input id="branchName" {...form.register("branchName")} />
            <FieldError message={form.formState.errors.branchName?.message} />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="country">
                {t("country")}
              </label>
              <Input id="country" {...form.register("country")} />
            <FieldError message={form.formState.errors.country?.message} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="defaultCurrency">
                {t("defaultCurrency")}
              </label>
              <Input id="defaultCurrency" maxLength={3} {...form.register("defaultCurrency")} />
            <FieldError message={form.formState.errors.defaultCurrency?.message} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="defaultLocale">
                {t("defaultLocale")}
              </label>
              <Select id="defaultLocale" {...form.register("defaultLocale")}>
                <option value="en">{t("localeOptions.en")}</option>
                <option value="de">{t("localeOptions.de")}</option>
                <option value="fr">{t("localeOptions.fr")}</option>
              </Select>
            </div>
          </div>
          {serverMessage ? (
            <p className="rounded-2xl border border-[var(--danger-soft)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">
              {resolveMessage(serverMessage)}
            </p>
          ) : null}
          <Button className="w-full" type="submit" disabled={isPending}>
            {isPending ? t("submitting") : t("submit")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
