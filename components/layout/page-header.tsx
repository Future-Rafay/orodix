import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  description?: string;
  action?: ReactNode;
};

export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 rounded-[28px] border border-white/70 bg-white/88 p-5 shadow-panel md:flex-row md:items-start md:justify-between md:p-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl text-[var(--foreground)]">{title}</h1>
        {description ? (
          <p className="max-w-3xl text-sm leading-6 text-[var(--muted-foreground)]">{description}</p>
        ) : null}
      </div>
      {action ? <div className="flex flex-wrap items-center gap-2 md:shrink-0">{action}</div> : null}
    </div>
  );
}
