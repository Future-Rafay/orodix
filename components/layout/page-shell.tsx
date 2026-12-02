import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type PageShellProps = {
  title: string;
  description?: string;
  primaryAction?: ReactNode;
  secondaryActions?: ReactNode;
  filtersSlot?: ReactNode;
  children: ReactNode;
  contentClassName?: string;
};

export function PageShell({
  title,
  description,
  primaryAction,
  secondaryActions,
  filtersSlot,
  children,
  contentClassName,
}: PageShellProps) {
  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-white/70 bg-white/88 p-6 shadow-panel">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight text-[var(--foreground)]">{title}</h1>
            {description ? (
              <p className="max-w-3xl text-sm leading-6 text-[var(--muted-foreground)]">{description}</p>
            ) : null}
          </div>
          {(secondaryActions || primaryAction) ? (
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
              {secondaryActions}
              {primaryAction}
            </div>
          ) : null}
        </div>
        {filtersSlot ? <div className="mt-4">{filtersSlot}</div> : null}
      </section>
      <div className={cn("min-w-0", contentClassName)}>{children}</div>
    </div>
  );
}
