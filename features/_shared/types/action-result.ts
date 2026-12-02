export type ActionResult<T = unknown> =
  | {
      ok: true;
      data: T;
      message?: string;
      debug?: ActionDebugInfo;
    }
  | {
      ok: false;
      error: string;
      code?: string;
      details?: unknown;
      debug?: ActionDebugInfo;
    };

export type ActionDebugInfo = {
  action: string;
  tenantId?: string;
  userId?: string;
  inputSummary?: Record<string, unknown>;
  dbOperation?: string;
  table?: string;
  rowCount?: number | null;
  insertedId?: string | null;
  timestamp: string;
};
