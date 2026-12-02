"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { Route } from "next";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { registerWithPasswordAction } from "@/features/auth/actions/auth-actions";
import { registerSchema, type RegisterValues } from "@/features/auth/schemas";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function RegisterForm() {
  const locale = useLocale() as Locale;
  const t = useTranslations("Auth.register.form");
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

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      companyName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  function onSubmit(values: RegisterValues) {
    setServerMessage(null);

    startTransition(async () => {
      const result = await registerWithPasswordAction({
        locale,
        values,
      });

      if (result.message) {
        setServerMessage(result.message);
      }
    });
  }

  return (
    <Card className="border-white/70 bg-white/88">
      <CardContent className="space-y-5 p-6">
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="fullName">
              {t("fullName")}
            </label>
            <Input
              id="fullName"
              placeholder={t("fullNamePlaceholder")}
              autoComplete="name"
              {...form.register("fullName")}
            />
            {form.formState.errors.fullName ? (
              <p className="text-sm text-[var(--danger)]">{t("fullNameError")}</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="companyName">
              {t("companyName")}
            </label>
            <Input
              id="companyName"
              placeholder={t("companyNamePlaceholder")}
              autoComplete="organization"
              {...form.register("companyName")}
            />
            {form.formState.errors.companyName ? (
              <p className="text-sm text-[var(--danger)]">{t("companyNameError")}</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="email">
              {t("email")}
            </label>
            <Input
              id="email"
              type="email"
              placeholder={t("emailPlaceholder")}
              autoComplete="email"
              {...form.register("email")}
            />
            {form.formState.errors.email ? (
              <p className="text-sm text-[var(--danger)]">{t("emailError")}</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="password">
              {t("password")}
            </label>
            <Input
              id="password"
              type="password"
              placeholder={t("passwordPlaceholder")}
              autoComplete="new-password"
              {...form.register("password")}
            />
            {form.formState.errors.password ? (
              <p className="text-sm text-[var(--danger)]">{t("passwordError")}</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="confirmPassword">
              {t("confirmPassword")}
            </label>
            <Input
              id="confirmPassword"
              type="password"
              placeholder={t("confirmPasswordPlaceholder")}
              autoComplete="new-password"
              {...form.register("confirmPassword")}
            />
            {form.formState.errors.confirmPassword ? (
              <p className="text-sm text-[var(--danger)]">{t("confirmPasswordError")}</p>
            ) : null}
          </div>
          {serverMessage ? (
            <p
              className={`rounded-2xl border px-4 py-3 text-sm ${
                serverMessage === "confirmation-required"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]"
                  : "border-[var(--danger-soft)] bg-[var(--danger-soft)] text-[var(--danger)]"
              }`}
            >
              {resolveMessage(serverMessage)}
            </p>
          ) : null}
          <Button className="w-full" type="submit" disabled={isPending}>
            {isPending ? t("submitting") : t("submit")}
          </Button>
        </form>
        <p className="text-sm leading-6 text-[var(--muted-foreground)]">
          {t("footer")}{" "}
          <Link
            href={buildLocalePath(locale, "/login") as Route}
            className="font-medium text-[var(--primary)]"
          >
            {t("loginLink")}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
