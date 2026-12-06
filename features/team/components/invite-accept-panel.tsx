"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { Route } from "next";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { FieldError } from "@/components/form/field-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/features/_shared/types/action-result";
import { acceptInvitationAction, signUpForInvitationAction } from "@/features/team/actions";
import { inviteSignUpSchema, type InviteSignUpValues } from "@/features/team/schemas";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";

type InviteAcceptPanelProps = {
  token: string;
  email: string;
  mode: "accept" | "sign-up";
};

export function InviteAcceptPanel({ token, email, mode }: InviteAcceptPanelProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Team");
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const loginHref = `${buildLocalePath(locale, "/login")}?redirect=${encodeURIComponent(buildLocalePath(locale, `/invite/${token}`))}`;

  const form = useForm<InviteSignUpValues>({
    resolver: zodResolver(inviteSignUpSchema),
    defaultValues: { fullName: "", password: "", confirmPassword: "" },
  });

  function showError(result: ActionResult<unknown> | undefined) {
    if (result && !result.ok) {
      setMessage({ tone: "error", text: t.has(`errors.${result.error}`) ? t(`errors.${result.error}`) : t("errors.unexpected") });
    }
  }

  if (mode === "accept") {
    return (
      <Card>
        <CardContent className="space-y-4 p-6">
          <Button
            type="button"
            className="w-full"
            disabled={isPending}
            onClick={() => {
              setMessage(null);
              startTransition(async () => showError(await acceptInvitationAction({ locale, token })));
            }}
          >
            {isPending ? t("accept.accepting") : t("accept.submit")}
          </Button>
          {message ? <p role="alert" className="text-sm text-danger">{message.text}</p> : null}
        </CardContent>
      </Card>
    );
  }

  function onSignUp(values: InviteSignUpValues) {
    setMessage(null);
    startTransition(async () => {
      const result = await signUpForInvitationAction({ locale, token, values });
      if (result?.ok && result.data.confirmationRequired) {
        setMessage({ tone: "success", text: t("accept.confirmEmail") });
        return;
      }
      showError(result);
    });
  }

  return (
    <Card>
      <CardContent className="space-y-5 p-6">
        <form className="space-y-4" onSubmit={form.handleSubmit(onSignUp)} noValidate>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="invite-signup-email">{t("accept.email")}</label>
            <Input id="invite-signup-email" type="email" value={email} readOnly disabled />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="invite-signup-name">{t("accept.fullName")}</label>
            <Input id="invite-signup-name" autoComplete="name" {...form.register("fullName")} />
            <FieldError message={form.formState.errors.fullName ? t("accept.fullNameError") : undefined} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="invite-signup-password">{t("accept.password")}</label>
            <Input id="invite-signup-password" type="password" autoComplete="new-password" {...form.register("password")} />
            <FieldError message={form.formState.errors.password ? t("accept.passwordError") : undefined} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="invite-signup-confirm">{t("accept.confirmPassword")}</label>
            <Input id="invite-signup-confirm" type="password" autoComplete="new-password" {...form.register("confirmPassword")} />
            <FieldError message={form.formState.errors.confirmPassword ? t("accept.confirmPasswordError") : undefined} />
          </div>
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? t("accept.creating") : t("accept.createAndJoin")}
          </Button>
        </form>
        {message ? (
          <p role={message.tone === "error" ? "alert" : "status"} className={message.tone === "error" ? "text-sm text-danger" : "text-sm text-success"}>
            {message.text}
          </p>
        ) : null}
        <p className="text-center text-sm text-muted-foreground">
          {t("accept.haveAccount")}{" "}
          <Link href={loginHref as Route} className="font-medium text-primary hover:underline">
            {t("accept.signIn")}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
