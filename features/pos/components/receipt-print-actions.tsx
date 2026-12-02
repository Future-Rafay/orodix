"use client";

import { useState, useTransition } from "react";

import {
  logReceiptPrintAction,
  reprintReceiptAction,
} from "@/features/pos/actions/pos-actions";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n";

type ReceiptPrintActionsProps = {
  locale: Locale;
  tenantId: string;
  salesDocumentId: string;
};

export function ReceiptPrintActions({
  locale,
  tenantId,
  salesDocumentId,
}: ReceiptPrintActionsProps) {
  const [message, setMessage] = useState<string | null>(null);
  const [receiptWidth, setReceiptWidth] = useState<"58mm" | "80mm">("80mm");
  const [isPending, startTransition] = useTransition();

  function applyReceiptWidth(width: "58mm" | "80mm") {
    setReceiptWidth(width);
    document.documentElement.style.setProperty("--pos-receipt-width", width);
  }

  function printReceipt() {
    startTransition(async () => {
      setMessage(null);
      const result = await logReceiptPrintAction({
        locale,
        tenantId,
        values: { salesDocumentId },
      });
      if (result?.status === "error") {
        setMessage(
          "Sale completed. Receipt could not be printed. You can reprint it from sales history.",
        );
        return;
      }
      window.print();
    });
  }

  function reprintReceipt() {
    startTransition(async () => {
      setMessage(null);
      const result = await reprintReceiptAction({
        locale,
        tenantId,
        values: { salesDocumentId },
      });
      if (result?.status === "error") {
        setMessage(result.message);
        return;
      }
      window.print();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <div className="inline-flex rounded-md border border-[var(--border)] bg-white p-1">
        {(["58mm", "80mm"] as const).map((width) => (
          <Button
            key={width}
            type="button"
            size="sm"
            variant={receiptWidth === width ? "default" : "ghost"}
            onClick={() => applyReceiptWidth(width)}
          >
            {width}
          </Button>
        ))}
      </div>
      <Button type="button" onClick={printReceipt} disabled={isPending}>
        Print Receipt
      </Button>
      <Button
        type="button"
        variant="secondary"
        onClick={reprintReceipt}
        disabled={isPending}
      >
        Reprint
      </Button>
      {message ? <p className="text-sm text-[var(--danger)]">{message}</p> : null}
    </div>
  );
}
