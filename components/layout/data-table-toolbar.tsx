import type { ReactNode } from "react";

import { SearchInput } from "@/components/layout/search-input";
import { Button } from "@/components/ui/button";

type DataTableToolbarProps = {
  placeholder: string;
  actions?: ReactNode;
  filters?: ReactNode;
  searchValue?: string;
  hiddenFields?: Record<string, string | undefined>;
  submitLabel?: string;
  summary?: ReactNode;
  resetHref?: string;
  resetLabel?: string;
};

export function DataTableToolbar({
  placeholder,
  actions,
  filters,
  searchValue,
  hiddenFields,
  submitLabel,
  summary,
  resetHref,
  resetLabel,
}: DataTableToolbarProps) {
  return (
    <div className="space-y-3 rounded-[24px] border border-white/70 bg-white/88 p-4">
      {summary ? <div className="text-sm text-[var(--muted-foreground)]">{summary}</div> : null}
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <form className="flex flex-1 flex-col gap-3 md:flex-row md:items-center" method="get">
          {hiddenFields
            ? Object.entries(hiddenFields).map(([key, value]) =>
                value ? <input key={key} type="hidden" name={key} value={value} /> : null,
              )
            : null}
          <SearchInput placeholder={placeholder} defaultValue={searchValue} />
          {filters ? <div className="flex flex-wrap items-center gap-2">{filters}</div> : null}
          {submitLabel ? (
            <Button type="submit" variant="secondary">
              {submitLabel}
            </Button>
          ) : null}
          {resetHref && resetLabel ? (
            <a
              href={resetHref}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-white px-4 py-2 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--muted)]"
            >
              {resetLabel}
            </a>
          ) : null}
        </form>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}
