"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";

import {
  completePosReturnAction,
  lookupPosReturnSaleAction,
} from "@/features/pos/actions/pos-actions";
import type {
  PosRegisterSessionRecord,
  PosReturnLookupLine,
  PosReturnReceiptPayload,
  PosTerminalRecord,
} from "@/features/pos/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatCurrency } from "@/lib/format";
import type { Locale } from "@/lib/i18n";

type PosReturnPanelProps = {
  locale: Locale;
  tenantId: string;
  terminals: PosTerminalRecord[];
  activeSessions: PosRegisterSessionRecord[];
};

type LookupSale = {
  id: string;
  document_number: string | null;
  branch_id: string | null;
  total_amount: number;
  issued_at: string | null;
};

export function PosReturnPanel({
  locale,
  tenantId,
  terminals,
  activeSessions,
}: PosReturnPanelProps) {
  const [query, setQuery] = useState("");
  const [terminalId, setTerminalId] = useState(terminals[0]?.id ?? "");
  const [refundMethod, setRefundMethod] = useState<
    "cash" | "card_manual" | "store_credit" | "exchange" | "no_refund"
  >("cash");
  const [reason, setReason] = useState("");
  const [sale, setSale] = useState<LookupSale | null>(null);
  const [lines, setLines] = useState<PosReturnLookupLine[]>([]);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [conditions, setConditions] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<PosReturnReceiptPayload | null>(null);
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("POS.returnPanel");
  const selectedTerminal =
    terminals.find((terminal) => terminal.id === terminalId) ?? null;
  const selectedSession =
    activeSessions.find((session) => session.terminal_id === terminalId) ?? null;

  function lookupSale() {
    startTransition(async () => {
      setMessage(null);
      setReceipt(null);
      const result = await lookupPosReturnSaleAction({
        tenantId,
        values: { query },
      });
      if (result.status === "error") {
        setMessage(result.message);
        return;
      }
      setSale({
        ...result.sale,
        total_amount: Number(result.sale.total_amount ?? 0),
      });
      setLines(result.lines);
      setQuantities({});
      setConditions({});
    });
  }

  function completeReturn() {
    if (!sale || !terminalId) return;
    if (selectedTerminal?.require_open_session && !selectedSession) {
      setMessage(t("sessionRequired"));
      return;
    }
    const selectedLines = lines
      .map((line) => ({
        sourceSalesDocumentLineId: line.sourceLineId,
        itemId: line.itemId ?? "",
        quantity: Number(quantities[line.sourceLineId] || 0),
        unitPrice: line.unitPrice,
        restockCondition:
          (conditions[line.sourceLineId] as
            | "sellable"
            | "damaged"
            | "open_box"
            | "quarantine"
            | undefined) ?? "sellable",
      }))
      .filter((line) => line.itemId && line.quantity > 0);

    startTransition(async () => {
      setMessage(null);
      const result = await completePosReturnAction({
        locale,
        tenantId,
        values: {
          sourceSalesDocumentId: sale.id,
          terminalId,
          registerSessionId: selectedSession?.id ?? null,
          refundMethod,
          reason,
          lines: selectedLines,
        },
      });
      if (result.status === "error") {
        setMessage(result.message);
        return;
      }
      setReceipt(result.receipt);
      setMessage(t("completed"));
    });
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
      <Card>
        <CardHeader>
          <CardTitle>{t("title")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-[1fr_220px_auto]">
            <Input
              placeholder={t("queryPlaceholder")}
              aria-label={t("queryPlaceholder")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <Select
              aria-label={t("terminal")}
              value={terminalId}
              onChange={(event) => setTerminalId(event.target.value)}
            >
              {terminals.map((terminal) => (
                <option key={terminal.id} value={terminal.id}>
                  {terminal.code} - {terminal.name}
                </option>
              ))}
            </Select>
            <Button type="button" disabled={isPending} onClick={lookupSale}>
              {t("lookup")}
            </Button>
          </div>

          {sale ? (
            <div className="rounded-md bg-muted p-3 text-sm">
              <div className="font-medium">
                {sale.document_number ?? sale.id}
              </div>
              <div className="text-muted-foreground">
                {formatCurrency(Number(sale.total_amount), locale, "CHF")}
              </div>
            </div>
          ) : null}
          {selectedTerminal?.require_open_session && !selectedSession ? (
            <div className="rounded-md border border-danger/30 bg-danger-soft p-3 text-sm text-danger" role="alert">
              {t("sessionRequired")}
            </div>
          ) : null}

          <div className="space-y-3">
            {lines.map((line) => (
              <div
                key={line.sourceLineId}
                className="grid gap-3 rounded-md border border-border p-3 md:grid-cols-[1fr_120px_160px]"
              >
                <div>
                  <div className="font-medium">{line.description}</div>
                  <div className="text-sm text-muted-foreground">
                    {t("maxReturnable", { count: line.maxReturnable })}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {formatCurrency(line.unitPrice, locale, "CHF")} /{" "}
                    {line.trackInventory ? t("stock") : t("service")}
                  </div>
                </div>
                <Input
                  aria-label={t("quantity")}
                  type="number"
                  min="0"
                  max={line.maxReturnable}
                  step="1"
                  value={quantities[line.sourceLineId] ?? ""}
                  onChange={(event) =>
                    setQuantities((current) => ({
                      ...current,
                      [line.sourceLineId]: event.target.value,
                    }))
                  }
                />
                <Select
                  aria-label={t("condition")}
                  value={conditions[line.sourceLineId] ?? "sellable"}
                  onChange={(event) =>
                    setConditions((current) => ({
                      ...current,
                      [line.sourceLineId]: event.target.value,
                    }))
                  }
                >
                  <option value="sellable">{t("conditions.sellable")}</option>
                  <option value="damaged">{t("conditions.damaged")}</option>
                  <option value="open_box">{t("conditions.open_box")}</option>
                  <option value="quarantine">{t("conditions.quarantine")}</option>
                </Select>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("refund")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Select
            aria-label={t("refundMethod")}
            value={refundMethod}
            onChange={(event) =>
              setRefundMethod(event.target.value as typeof refundMethod)
            }
          >
            <option value="cash">{t("methods.cash")}</option>
            <option value="card_manual">{t("methods.card_manual")}</option>
            <option value="store_credit">{t("methods.store_credit")}</option>
            <option value="exchange">{t("methods.exchange")}</option>
            <option value="no_refund">{t("methods.no_refund")}</option>
          </Select>
          {refundMethod === "exchange" ? (
            <div className="rounded-md bg-muted p-3 text-sm text-muted-foreground">
              {t("exchangeHint")}
            </div>
          ) : null}
          <Input
            placeholder={t("reason")}
            aria-label={t("reason")}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <Button
            type="button"
            className="w-full"
            disabled={isPending || !sale}
            onClick={completeReturn}
          >
            {t("complete")}
          </Button>
          {message ? <p className="text-sm" role="status">{message}</p> : null}
          {receipt ? (
            <div className="rounded-md border border-border p-3 text-sm">
              <div className="font-semibold">{receipt.returnNumber}</div>
              <div>{t("original", { number: receipt.originalReceiptNumber ?? "" })}</div>
              <div>{t("refundAmount", { amount: formatCurrency(receipt.refundAmount, locale, "CHF") })}</div>
              <Button type="button" className="mt-3" onClick={() => window.print()}>
                {t("print")}
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
