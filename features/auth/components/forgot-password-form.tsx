"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { Route } from "next";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { forgotPasswordAction } from "@/features/auth/actions/auth-actions";
import { forgotPasswordSchema, type ForgotPasswordValues } from "@/features/auth/schemas";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function ForgotPasswordForm() {
  const locale = useLocale() as Locale;
  const t = useTranslations("Auth.forgotPassword.form");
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

  const form = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  function onSubmit(values: ForgotPasswordValues) {
    setServerMessage(null);

    startTransition(async () => {
      const result = await forgotPasswordAction({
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
          {serverMessage ? (
            <p
              className={`rounded-2xl border px-4 py-3 text-sm ${
                serverMessage === "recovery-sent"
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
          <Link
            href={buildLocalePath(locale, "/login") as Route}
            className="font-medium text-[var(--primary)]"
          >
            {t("backToLogin")}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
