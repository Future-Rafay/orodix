"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { Route } from "next";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { signInWithPasswordAction } from "@/features/auth/actions/auth-actions";
import { signInSchema, type SignInValues } from "@/features/auth/schemas";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type LoginFormProps = {
  redirectTo?: string;
};

export function LoginForm({ redirectTo }: LoginFormProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Auth.login.form");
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

  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  function onSubmit(values: SignInValues) {
    setServerMessage(null);

    startTransition(async () => {
      const result = await signInWithPasswordAction({
        locale,
        redirectTo,
        values,
      });

      if (result.status === "error" && result.message) {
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
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <label className="text-sm font-medium" htmlFor="password">
                {t("password")}
              </label>
              <Link
                href={buildLocalePath(locale, "/forgot-password") as Route}
                className="text-sm font-medium text-[var(--primary)]"
              >
                {t("forgotLink")}
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              placeholder={t("passwordPlaceholder")}
              autoComplete="current-password"
              {...form.register("password")}
            />
            {form.formState.errors.password ? (
              <p className="text-sm text-[var(--danger)]">{t("passwordError")}</p>
            ) : null}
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
        <p className="text-sm leading-6 text-[var(--muted-foreground)]">
          {t("footer")}{" "}
          <Link
            href={buildLocalePath(locale, "/register") as Route}
            className="font-medium text-[var(--primary)]"
          >
            {t("registerLink")}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
