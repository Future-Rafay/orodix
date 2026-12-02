import type { ReactNode } from "react";

import { PageShell } from "@/components/layout/page-shell";

type FormPageShellProps = {
  title: string;
  description?: string;
  headerAction?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
};

export function FormPageShell({
  title,
  description,
  headerAction,
  aside,
  children,
}: FormPageShellProps) {
  return (
    <PageShell title={title} description={description} primaryAction={headerAction}>
      <div className={aside ? "grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]" : ""}>
        <div className="min-w-0">{children}</div>
        {aside ? <aside className="space-y-4">{aside}</aside> : null}
      </div>
    </PageShell>
  );
}
