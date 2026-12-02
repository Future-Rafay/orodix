"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { FieldError } from "@/components/form/field-error";
import { saveReminderSettingsAction, sendReminderAction } from "@/features/invoices/actions/invoice-actions";
import { reminderSettingsSchema, reminderSendSchema, type ReminderSendValues, type ReminderSettingsValues } from "@/features/invoices/schemas";
import type { ReminderSettingsRecord } from "@/features/invoices/types";
import type { Locale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function ReminderSettingsForm({ tenantId, settings }: { tenantId: string; settings: ReminderSettingsRecord | null }) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Reminders.settingsForm");
  const common = useTranslations("Invoices.common");
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const form = useForm<ReminderSettingsValues>({
    resolver: zodResolver(reminderSettingsSchema),
    defaultValues: {
      defaultFee: Number(settings?.default_fee ?? 0),
      intervalDays: Number(settings?.interval_days ?? 7),
      senderName: settings?.sender_name ?? "",
      senderEmail: settings?.sender_email ?? "",
    },
  });

  function onSubmit(values: ReminderSettingsValues) {
    setServerMessage(null);
    startTransition(async () => {
      const result = await saveReminderSettingsAction({ locale, tenantId, values });
      if (result?.status === "error") setServerMessage(result.message);
    });
  }

  return (
    <Card className="border-white/70 bg-white/88">
      <CardHeader><CardTitle>{t("title")}</CardTitle></CardHeader>
      <CardContent>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <div className="space-y-2"><label className="text-sm font-medium">{t("defaultFee")}</label><Input type="number" step="0.01" {...form.register("defaultFee")} /><FieldError message={form.formState.errors.defaultFee?.message} /></div>
          <div className="space-y-2"><label className="text-sm font-medium">{t("intervalDays")}</label><Input type="number" step="1" {...form.register("intervalDays")} /><FieldError message={form.formState.errors.intervalDays?.message} /></div>
          <div className="space-y-2"><label className="text-sm font-medium">{t("senderName")}</label><Input {...form.register("senderName")} /><FieldError message={form.formState.errors.senderName?.message} /></div>
          <div className="space-y-2"><label className="text-sm font-medium">{t("senderEmail")}</label><Input type="email" {...form.register("senderEmail")} /><FieldError message={form.formState.errors.senderEmail?.message} /></div>
          {serverMessage ? <p className="md:col-span-2 text-sm text-[var(--danger)]">{common(`messages.${serverMessage}`)}</p> : null}
          <div className="md:col-span-2"><Button type="submit" disabled={isPending}>{isPending ? t("submitting") : t("submit")}</Button></div>
        </form>
      </CardContent>
    </Card>
  );
}

export function ReminderSendForm({ tenantId, invoiceId }: { tenantId: string; invoiceId: string }) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Reminders.sendForm");
  const common = useTranslations("Invoices.common");
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const form = useForm<ReminderSendValues>({
    resolver: zodResolver(reminderSendSchema),
    defaultValues: {
      notes: "",
    },
  });

  function onSubmit(values: ReminderSendValues) {
    setServerMessage(null);
    startTransition(async () => {
      const result = await sendReminderAction({ locale, tenantId, invoiceId, values });
      if (result?.status === "error") setServerMessage(result.message);
    });
  }

  return (
    <Card className="border-white/70 bg-white/88">
      <CardHeader><CardTitle>{t("title")}</CardTitle></CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <div className="space-y-2">
            <label className="text-sm font-medium">{t("notes")}</label>
            <Textarea {...form.register("notes")} />
            <FieldError message={form.formState.errors.notes?.message} />
          </div>
          {serverMessage ? <p className="text-sm text-[var(--danger)]">{common(`messages.${serverMessage}`)}</p> : null}
          <Button type="submit" disabled={isPending}>{isPending ? t("submitting") : t("submit")}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
