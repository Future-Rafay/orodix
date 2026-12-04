import type { Route } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  description?: string;
  /** Right-aligned actions; put the primary action last. */
  action?: ReactNode;
  /** Shown next to the title: status badges, document numbers. */
  meta?: ReactNode;
  /** Back link for detail and editor pages. */
  back?: { href: string; label: string };
};

/** The one page title block: same type scale, spacing and action placement on every page. */
export function PageHeader({ title, description, action, meta, back }: PageHeaderProps) {
  return (
    <div className="space-y-3">
      {back ? (
        <Link
          href={back.href as Route}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="size-4" />
          {back.label}
        </Link>
      ) : null}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
            {meta}
          </div>
          {description ? <p className="max-w-3xl text-sm leading-6 text-muted-foreground">{description}</p> : null}
        </div>
        {/* Children may shrink, so a long help link truncates instead of widening the page on phones. */}
        {action ? (
          <div className="flex min-w-0 flex-wrap items-center gap-2 md:shrink-0 md:justify-end [&>*]:min-w-0 [&>*]:max-w-full">{action}</div>
        ) : null}
      </div>
    </div>
  );
}
