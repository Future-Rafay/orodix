import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type FormActionsProps = {
  /** Left side: status text such as "Unsaved changes" or "Saved 2 min ago". */
  status?: ReactNode;
  /** Right side, in order: Cancel, secondary (e.g. Save draft), primary last. Never a destructive button here. */
  children: ReactNode;
  className?: string;
};

/** Sticky bottom bar for editor pages, so Save is always reachable on long forms. */
export function FormActions({ status, children, className }: FormActionsProps) {
  return (
    <div
      className={cn(
        "no-print sticky bottom-0 z-20 -mx-4 flex flex-col-reverse gap-3 border-t border-border bg-card/95 px-4 py-3 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between md:-mx-6 md:px-6 lg:-mx-8 lg:px-8",
        className,
      )}
    >
      <div className="text-sm text-muted-foreground">{status}</div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">{children}</div>
    </div>
  );
}
