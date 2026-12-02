"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { openRegisterSessionAction } from "@/features/pos/actions/pos-actions";
import type { PosTerminalRecord } from "@/features/pos/types";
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
import { ActionErrorPanel, DebugPanel, type ActionErrorState } from "./action-feedback";

type OpenSessionDebugInfo = {
  tenantId: string;
  userId: string | null;
  userEmail: string | null;
  terminalId: string;
  terminalCode: string;
  terminalName: string;
  terminalBranchId: string | null;
  terminalBranchLabel: string;
  terminalActive: boolean;
  requireOpenSession: boolean;
  currentOpenSessionId: string | null;
};

type OpenSessionFormProps = {
  locale: Locale;
  tenantId: string;
  terminal: PosTerminalRecord;
  branchLabel: string;
  cashierLabel: string;
  debugInfo: OpenSessionDebugInfo;
};

export function OpenSessionForm({
  locale,
  tenantId,
  terminal,
  branchLabel,
  cashierLabel,
  debugInfo,
}: OpenSessionFormProps) {
  const t = useTranslations("POS.session");
  const router = useRouter();
  const [openingCashAmount, setOpeningCashAmount] = useState("0");
  const [note, setNote] = useState("");
  const [errorState, setErrorState] = useState<ActionErrorState | null>(null);
  const [isPending, startTransition] = useTransition();
  const isDev = process.env.NODE_ENV === "development";

  return (
    <Card className="border-white/70 bg-white/88">
      <CardHeader>
        <CardTitle>{t("openTitle")}</CardTitle>
        <CardDescription>
          {t("openDescription", { terminal: terminal.name })}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 rounded-2xl bg-[var(--muted)] p-4 text-sm md:grid-cols-3">
          <div>
            <div className="text-[var(--muted-foreground)]">Terminal</div>
            <div className="font-medium">
              {terminal.name} ({terminal.code})
            </div>
          </div>
          <div>
            <div className="text-[var(--muted-foreground)]">Branch</div>
            <div className="font-medium">{branchLabel}</div>
          </div>
          <div>
            <div className="text-[var(--muted-foreground)]">Cashier</div>
            <div className="font-medium">{cashierLabel}</div>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium">{t("openingCashAmount")}</label>
            <Input
              type="number"
              step="0.01"
              value={openingCashAmount}
              onChange={(event) => setOpeningCashAmount(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">{t("note")}</label>
            <Input value={note} onChange={(event) => setNote(event.target.value)} />
          </div>
        </div>

        {isDev ? (
          <DebugPanel
            title="POS register debug"
            rows={[
              { label: "Tenant", value: debugInfo.tenantId },
              { label: "User ID", value: debugInfo.userId },
              { label: "User email", value: debugInfo.userEmail },
              { label: "Terminal ID", value: debugInfo.terminalId },
              { label: "Terminal", value: `${debugInfo.terminalName} (${debugInfo.terminalCode})` },
              { label: "Branch", value: debugInfo.terminalBranchLabel },
              { label: "Branch ID", value: debugInfo.terminalBranchId },
              { label: "Terminal active", value: debugInfo.terminalActive },
              { label: "Require open session", value: debugInfo.requireOpenSession },
              { label: "Open session ID", value: debugInfo.currentOpenSessionId },
              { label: "Opening cash amount", value: openingCashAmount || "0" },
            ]}
          />
        ) : null}

        <Button
          type="button"
          size="lg"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => {
              setErrorState(null);
              const result = await openRegisterSessionAction({
                locale,
                tenantId,
                values: {
                  terminalId: terminal.id,
                  openingCashAmount: Number(openingCashAmount || 0),
                  note,
                },
              });

              if (!result?.ok) {
                setErrorState({
                  error: result?.error ?? "Could not open register session.",
                  code: result?.code,
                  details:
                    result && !result.ok && "details" in result
                      ? result.details
                      : undefined,
                  debug:
                    isDev && result && !result.ok && "debug" in result
                      ? result.debug
                      : undefined,
                });
                return;
              }

              setErrorState(null);
              router.refresh();
            })
          }
        >
          {isPending ? t("opening") : t("openAction")}
        </Button>

        <ActionErrorPanel
          title="Could not open register session."
          actionName="openRegisterSessionAction"
          errorState={errorState}
        />
      </CardContent>
    </Card>
  );
}
