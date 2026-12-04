import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type StatCardProps = {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  /** Colors the hint for alerts, e.g. overdue amounts. */
  tone?: "default" | "success" | "warning" | "danger";
  className?: string;
};

const toneClass = {
  default: "text-muted-foreground",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
} as const;

/** One key figure: label, big tabular number, short hint. Used on dashboards, reports and detail headers. */
export function StatCard({ label, value, hint, tone = "default", className }: StatCardProps) {
  return (
    <div className={cn("rounded-lg border border-border bg-card p-4 shadow-xs md:p-5", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      {hint ? <p className={cn("mt-1 text-sm", toneClass[tone])}>{hint}</p> : null}
    </div>
  );
}
