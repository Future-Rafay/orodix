"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { FieldError } from "@/components/form/field-error";
import { recordInvoicePaymentAction } from "@/features/invoices/actions/invoice-actions";
import { paymentSchema, type PaymentFormValues } from "@/features/invoices/schemas";
import type { Locale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { todayIn } from "@/lib/dates";

type PaymentFormProps = {
  tenantId: string;
  invoiceId: string;
};

export function PaymentForm({ tenantId, invoiceId }: PaymentFormProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Invoices.paymentForm");
  const common = useTranslations("Invoices.common");
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      paymentDate: todayIn(),
      method: "bank_transfer",
      amount: 0,
      reference: "",
      notes: "",
    },
  });

  function onSubmit(values: PaymentFormValues) {
    setServerMessage(null);
    startTransition(async () => {
      const result = await recordInvoicePaymentAction({ locale, tenantId, invoiceId, values });
      if (result?.status === "error") setServerMessage(result.message);
    });
  }

  return (
    <Card className="border-white/70 bg-white/88">
      <CardHeader><CardTitle>{t("title")}</CardTitle></CardHeader>
      <CardContent>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <div className="space-y-2">
            <label className="text-sm font-medium">{t("paymentDate")}</label>
            <Input type="date" {...form.register("paymentDate")} />
            <FieldError message={form.formState.errors.paymentDate?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">{t("method")}</label>
            <Select {...form.register("method")}>
              {(["bank_transfer", "cash", "card", "twint", "other"] as const).map((method) => (
                <option key={method} value={method}>{t(`methods.${method}`)}</option>
              ))}
            </Select>
            <FieldError message={form.formState.errors.method?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">{t("amount")}</label>
            <Input type="number" step="0.01" {...form.register("amount")} />
            <FieldError message={form.formState.errors.amount?.message} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">{t("reference")}</label>
            <Input {...form.register("reference")} />
            <FieldError message={form.formState.errors.reference?.message} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <label className="text-sm font-medium">{t("notes")}</label>
            <Textarea {...form.register("notes")} />
            <FieldError message={form.formState.errors.notes?.message} />
          </div>
          {serverMessage ? <p className="md:col-span-2 text-sm text-[var(--danger)]">{common(`messages.${serverMessage}`)}</p> : null}
          <div className="md:col-span-2">
            <Button type="submit" disabled={isPending}>{isPending ? t("submitting") : t("submit")}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
