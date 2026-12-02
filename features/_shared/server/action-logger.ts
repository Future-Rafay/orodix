import type { PostgrestError } from "@supabase/supabase-js";

import type { ActionDebugInfo } from "@/features/_shared/types/action-result";

const SENSITIVE_KEY_PATTERN = /(password|secret|token|api[_-]?key|authorization|cookie|session|jwt)/i;

type LogContext = Partial<ActionDebugInfo> & {
  error?: unknown;
  supabaseError?: Partial<PostgrestError> | null;
};

function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, nestedValue]) => [
        key,
        SENSITIVE_KEY_PATTERN.test(key) ? "[redacted]" : sanitizeValue(nestedValue),
      ]),
    );
  }

  return value;
}

function buildPayload(context: LogContext) {
  return sanitizeValue({
    action: context.action,
    tenantId: context.tenantId,
    userId: context.userId,
    table: context.table,
    dbOperation: context.dbOperation,
    inputSummary: context.inputSummary,
    rowCount: context.rowCount,
    insertedId: context.insertedId,
    supabase: context.supabaseError
      ? {
          code: context.supabaseError.code,
          message: context.supabaseError.message,
          details: context.supabaseError.details,
          hint: context.supabaseError.hint,
        }
      : undefined,
    error: context.error instanceof Error ? context.error.message : context.error,
    timestamp: context.timestamp ?? new Date().toISOString(),
  });
}

function log(level: "log" | "warn" | "error", label: string, context: LogContext) {
  if (process.env.NODE_ENV !== "development") {
    return;
  }

  console[level](`[action:${label}]`, buildPayload(context));
}

export function logActionStart(context: LogContext) {
  log("log", "start", context);
}

export function logActionSuccess(context: LogContext) {
  log("log", "success", context);
}

export function logActionError(context: LogContext) {
  log("error", "error", context);
}

export function logSupabaseError(context: LogContext & { supabaseError: Partial<PostgrestError> }) {
  log("error", "supabase-error", context);
}

export function makeDebug(params: Partial<ActionDebugInfo> & { action: string }): ActionDebugInfo {
  return {
    action: params.action,
    tenantId: params.tenantId,
    userId: params.userId,
    inputSummary: params.inputSummary,
    dbOperation: params.dbOperation,
    table: params.table,
    rowCount: params.rowCount,
    insertedId: params.insertedId,
    timestamp: new Date().toISOString(),
  };
}
