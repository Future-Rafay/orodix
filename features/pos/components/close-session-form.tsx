"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { closeRegisterSessionAction } from "@/features/pos/actions/pos-actions";
import type {
  PosRegisterSessionRecord,
  PosRegisterSessionSummary,
} from "@/features/pos/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/lib/i18n";
import { ActionErrorPanel, type ActionErrorState } from "./action-feedback";
import { ClientFormattedDateTime } from "./client-date-time";

type CloseSessionFormProps = {
  locale: Locale;
  tenantId: string;
  terminalId: string;
  session: PosRegisterSessionRecord;
  summary: PosRegisterSessionSummary;
};

export function CloseSessionForm({
  locale,
  tenantId,
  terminalId,
  session,
  summary,
}: CloseSessionFormProps) {
  const t = useTranslations("POS.session");
  const router = useRouter();
  const [countedCashAmount, setCountedCashAmount] = useState("");
  const [note, setNote] = useState("");
  const [errorState, setErrorState] = useState<ActionErrorState | null>(null);
  const [isPending, startTransition] = useTransition();
  const counted = Number(countedCashAmount || 0);
  const variance = countedCashAmount
    ? counted - summary.expectedCashAmount
    : null;

  return (
    <Card className="border-white/70 bg-white/88">
      <CardHeader>
        <CardTitle>{t("closeTitle")}</CardTitle>
        <CardDescription>{t("closeDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium">{t("countedCashAmount")}</label>
            <Input
              type="number"
              step="0.01"
              value={countedCashAmount}
              onChange={(event) => setCountedCashAmount(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">{t("note")}</label>
            <Input value={note} onChange={(event) => setNote(event.target.value)} />
          </div>
        </div>
        <div className="grid gap-3 rounded-2xl bg-[var(--muted)] p-4 text-sm md:grid-cols-3">
          <div>
            {t("openedAt")}:{" "}
            <ClientFormattedDateTime
              value={session.opened_at}
              locale={locale}
              placeholder="-"
            />
          </div>
          <div>
            {t("openedBy")}: {session.opened_by}
          </div>
          <div>
            {t("openingCashAmount")}: {summary.openingCashAmount.toFixed(2)}
          </div>
          <div>
            {t("cashSales")}: {summary.cashSales.toFixed(2)}
          </div>
          <div>
            {t("manualCashIn")}: {summary.manualCashIn.toFixed(2)}
          </div>
          <div>
            {t("manualCashOut")}: {summary.manualCashOut.toFixed(2)}
          </div>
          <div>
            {t("expectedCash")}: {summary.expectedCashAmount.toFixed(2)}
          </div>
          <div>
            {t("cardTotal")}: {summary.cardTotal.toFixed(2)}
          </div>
          <div>
            {t("mobilePaymentTotal")}: {summary.mobilePaymentTotal.toFixed(2)}
          </div>
          <div>
            {t("otherPaymentTotal")}: {summary.otherPaymentTotal.toFixed(2)}
          </div>
          <div>
            {t("totalSales")}: {summary.totalSales.toFixed(2)}
          </div>
          <div>
            {t("salesCount")}: {summary.salesCount}
          </div>
          <div>
            {t("variance")}: {variance === null ? "-" : variance.toFixed(2)}
          </div>
        </div>
        <Button
          type="button"
          size="lg"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => {
              setErrorState(null);
              const result = await closeRegisterSessionAction({
                locale,
                tenantId,
                terminalId,
                values: {
                  sessionId: session.id,
                  countedCashAmount: Number(countedCashAmount || 0),
                  note,
                },
              });

              if (!result?.ok) {
                setErrorState({
                  error: result?.error ?? "Could not close register session.",
                  code: result?.code,
                  details:
                    result && !result.ok && "details" in result
                      ? result.details
                      : undefined,
                  debug:
                    process.env.NODE_ENV === "development" &&
                    result &&
                    !result.ok &&
                    "debug" in result
                      ? result.debug
                      : undefined,
                });
                return;
              }

              setErrorState(null);
              router.push(`/${locale}/pos`);
            })
          }
        >
          {isPending ? t("closing") : t("closeAction")}
        </Button>

        <ActionErrorPanel
          title="Could not close register session."
          actionName="closeRegisterSessionAction"
          errorState={errorState}
        />
      </CardContent>
    </Card>
  );
}
