import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type FormSectionProps = {
  title: string;
  description?: string;
  children: ReactNode;
  /** Danger zone styling for destructive settings; keep it as the last section. */
  tone?: "default" | "danger";
  className?: string;
};

/** A titled group of fields. Explanation on the left from lg, fields on the right; stacked below. */
export function FormSection({ title, description, children, tone = "default", className }: FormSectionProps) {
  return (
    <section
      className={cn(
        "grid gap-4 rounded-lg border bg-card p-4 shadow-xs md:p-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-8",
        tone === "danger" ? "border-danger/40" : "border-border",
        className,
      )}
    >
      <div className="space-y-1">
        <h2 className={cn("text-base font-semibold", tone === "danger" && "text-danger")}>{title}</h2>
        {description ? <p className="text-sm leading-6 text-muted-foreground">{description}</p> : null}
      </div>
      <div className="min-w-0 space-y-4">{children}</div>
    </section>
  );
}
