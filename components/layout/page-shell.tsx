import type { ComponentProps, ReactNode } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { cn } from "@/lib/utils";

type PageShellProps = Omit<ComponentProps<typeof PageHeader>, "action"> & {
  primaryAction?: ReactNode;
  secondaryActions?: ReactNode;
  /** List pages: the filter bar, directly under the header. */
  filtersSlot?: ReactNode;
  /** Detail and editor pages: a right column (metadata, totals, history). Stacks below on small screens. */
  aside?: ReactNode;
  children: ReactNode;
  contentClassName?: string;
};

/**
 * The page template for every admin screen (docs/01-ux-principles.md):
 * list = header + filtersSlot + table, detail/editor = header + content + aside,
 * settings/report = header + sections.
 */
export function PageShell({
  primaryAction,
  secondaryActions,
  filtersSlot,
  aside,
  children,
  contentClassName,
  ...header
}: PageShellProps) {
  const actions =
    secondaryActions || primaryAction ? (
      <>
        {secondaryActions}
        {primaryAction}
      </>
    ) : undefined;

  return (
    <div className="space-y-6">
      <PageHeader {...header} action={actions} />
      {filtersSlot}
      {aside ? (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className={cn("min-w-0 space-y-6", contentClassName)}>{children}</div>
          <aside className="space-y-4 xl:sticky xl:top-20">{aside}</aside>
        </div>
      ) : (
        <div className={cn("min-w-0 space-y-6", contentClassName)}>{children}</div>
      )}
    </div>
  );
}
