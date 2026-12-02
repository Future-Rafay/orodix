"use client";

import { useState, useTransition } from "react";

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
      setMessage("Open register session required for this terminal.");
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
      setMessage("Return completed.");
    });
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>Return mode</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-[1fr_220px_auto]">
            <Input
              placeholder="Receipt number or sale id"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <Select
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
              Lookup
            </Button>
          </div>

          {sale ? (
            <div className="rounded-xl bg-[var(--muted)] p-3 text-sm">
              <div className="font-medium">
                {sale.document_number ?? sale.id}
              </div>
              <div className="text-[var(--muted-foreground)]">
                {formatCurrency(Number(sale.total_amount), locale, "CHF")}
              </div>
            </div>
          ) : null}
          {selectedTerminal?.require_open_session && !selectedSession ? (
            <div className="rounded-xl border border-[var(--danger)] bg-white p-3 text-sm text-[var(--danger)]">
              Open register session required for returns on this terminal.
            </div>
          ) : null}

          <div className="space-y-3">
            {lines.map((line) => (
              <div
                key={line.sourceLineId}
                className="grid gap-3 rounded-xl border border-[var(--border)] p-3 md:grid-cols-[1fr_120px_160px]"
              >
                <div>
                  <div className="font-medium">{line.description}</div>
                  <div className="text-sm text-[var(--muted-foreground)]">
                    Max returnable {line.maxReturnable}
                  </div>
                  <div className="text-sm text-[var(--muted-foreground)]">
                    {formatCurrency(line.unitPrice, locale, "CHF")} /{" "}
                    {line.trackInventory ? "stock" : "service"}
                  </div>
                </div>
                <Input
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
                  value={conditions[line.sourceLineId] ?? "sellable"}
                  onChange={(event) =>
                    setConditions((current) => ({
                      ...current,
                      [line.sourceLineId]: event.target.value,
                    }))
                  }
                >
                  <option value="sellable">Sellable</option>
                  <option value="damaged">Damaged</option>
                  <option value="open_box">Open box</option>
                  <option value="quarantine">Quarantine</option>
                </Select>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-white/70 bg-white/92">
        <CardHeader>
          <CardTitle>Refund</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Select
            value={refundMethod}
            onChange={(event) =>
              setRefundMethod(event.target.value as typeof refundMethod)
            }
          >
            <option value="cash">Cash</option>
            <option value="card_manual">Card manual</option>
            <option value="store_credit">Store credit</option>
            <option value="exchange">Exchange</option>
            <option value="no_refund">No refund</option>
          </Select>
          {refundMethod === "exchange" ? (
            <div className="rounded-xl bg-[var(--muted)] p-3 text-sm text-[var(--muted-foreground)]">
              Basic exchange placeholder: complete this return, then start a new
              sale for the replacement item.
            </div>
          ) : null}
          <Input
            placeholder="Reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <Button
            type="button"
            className="w-full"
            disabled={isPending || !sale}
            onClick={completeReturn}
          >
            Complete return
          </Button>
          {message ? <p className="text-sm">{message}</p> : null}
          {receipt ? (
            <div className="rounded-xl border border-[var(--border)] p-3 text-sm">
              <div className="font-semibold">{receipt.returnNumber}</div>
              <div>Original: {receipt.originalReceiptNumber}</div>
              <div>Refund: {formatCurrency(receipt.refundAmount, locale, "CHF")}</div>
              <Button type="button" className="mt-3" onClick={() => window.print()}>
                Print
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
