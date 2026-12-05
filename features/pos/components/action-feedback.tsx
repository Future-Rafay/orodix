"use client";

import type { ReactNode } from "react";

export type ActionErrorState = {
  error: string;
  code?: string;
  details?: unknown;
  debug?: unknown;
};

type ActionErrorPanelProps = {
  title: string;
  actionName: string;
  errorState: ActionErrorState | null;
};

type DebugRow = {
  label: string;
  value: ReactNode;
};

type DebugPanelProps = {
  title: string;
  rows: DebugRow[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function formatValue(value: unknown) {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  if (typeof value === "string" || typeof value === "number") {
    return value;
  }

  return JSON.stringify(value, null, 2);
}

export function ActionErrorPanel({
  title,
  actionName,
  errorState,
}: ActionErrorPanelProps) {
  if (!errorState) {
    return null;
  }

  const isDev = process.env.NODE_ENV === "development";
  const details = isRecord(errorState.details) ? errorState.details : null;
  const hasSupabaseDetails = isRecord(details?.supabase);
  const hasStructuredDetails =
    Boolean(details?.table) ||
    Boolean(details?.operation) ||
    Boolean(details?.payloadSummary) ||
    hasSupabaseDetails;

  return (
    <div role="alert" className="space-y-2 rounded-md border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
      <div className="font-medium">{title}</div>
      {!isDev && !hasSupabaseDetails ? (
        <div className="text-sm text-danger">{errorState.error}</div>
      ) : null}
      {isDev ? (
        <div className="space-y-2">
          <div className="text-sm text-danger">Reason: {errorState.error}</div>
          {errorState.code ? (
            <div className="text-xs uppercase tracking-wide text-danger">
              Code: {errorState.code}
            </div>
          ) : null}
          <div className="rounded-md border border-danger/30 bg-card p-3 text-xs text-danger">
            <div className="mb-2 font-semibold">Technical details</div>
            <div className="grid gap-1">
              <div>Action: {actionName}</div>
              {details?.table ? <div>Table: {String(details.table)}</div> : null}
              {details?.operation ? (
                <div>Operation: {String(details.operation)}</div>
              ) : null}
              {details?.payloadSummary ? (
                <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg bg-danger-soft p-2 text-[11px]">
                  {JSON.stringify(details.payloadSummary, null, 2)}
                </pre>
              ) : null}
              {isRecord(details?.supabase) ? (
                <div className="mt-2 space-y-1">
                  <div>Supabase message: {String(details.supabase.message ?? "-")}</div>
                  <div>Supabase code: {String(details.supabase.code ?? "-")}</div>
                  <div>Supabase details: {String(details.supabase.details ?? "-")}</div>
                  <div>Supabase hint: {String(details.supabase.hint ?? "-")}</div>
                </div>
              ) : null}
              {details && !hasStructuredDetails ? (
                <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg bg-danger-soft p-2 text-[11px]">
                  {JSON.stringify(details, null, 2)}
                </pre>
              ) : null}
            </div>
          </div>
          {errorState.debug ? (
            <div className="rounded-md border border-danger/30 bg-card p-3 text-xs text-danger">
              <div className="mb-2 font-semibold">Action debug</div>
              <pre className="overflow-x-auto whitespace-pre-wrap">
                {JSON.stringify(errorState.debug, null, 2)}
              </pre>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function DebugPanel({ title, rows }: DebugPanelProps) {
  if (process.env.NODE_ENV !== "development" || rows.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2 rounded-md border border-border bg-muted p-4 text-xs text-foreground">
      <div className="font-medium">{title}</div>
      <div className="grid gap-2 md:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label} className="rounded-md border border-border bg-card p-3">
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{row.label}</div>
            <div className="mt-1 whitespace-pre-wrap font-medium text-foreground">{formatValue(row.value)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
