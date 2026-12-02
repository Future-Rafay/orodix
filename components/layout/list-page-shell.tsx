import type { ReactNode } from "react";

import { PageShell } from "@/components/layout/page-shell";

type ListPageShellProps = {
  title: string;
  description?: string;
  headerAction?: ReactNode;
  toolbar?: ReactNode;
  children: ReactNode;
};

export function ListPageShell({
  title,
  description,
  headerAction,
  toolbar,
  children,
}: ListPageShellProps) {
  return (
    <PageShell title={title} description={description} primaryAction={headerAction} filtersSlot={toolbar}>
      {children}
    </PageShell>
  );
}
