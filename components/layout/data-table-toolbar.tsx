import type { ReactNode } from "react";

import { SearchInput } from "@/components/layout/search-input";
import { Button, buttonVariants } from "@/components/ui/button";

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

/** List filter bar: a GET form, so filters live in the URL and survive reloads and shared links. */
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
    <div className="space-y-3 rounded-lg border border-border bg-card p-3 shadow-xs md:p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <form className="flex flex-1 flex-col gap-3" method="get">
          {hiddenFields
            ? Object.entries(hiddenFields).map(([key, value]) =>
                value ? <input key={key} type="hidden" name={key} value={value} /> : null,
              )
            : null}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <SearchInput placeholder={placeholder} defaultValue={searchValue} className="sm:max-w-sm" />
            {!filters ? <ToolbarButtons submitLabel={submitLabel} resetHref={resetHref} resetLabel={resetLabel} /> : null}
          </div>
          {/* Two columns even on phones keeps a long filter set short; four on desktop. */}
          {filters ? (
            <>
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{filters}</div>
              <ToolbarButtons submitLabel={submitLabel} resetHref={resetHref} resetLabel={resetLabel} />
            </>
          ) : null}
        </form>
        {actions ? <div className="flex flex-wrap items-center gap-2 md:shrink-0">{actions}</div> : null}
      </div>
      {summary ? <div className="border-t border-border pt-3 text-sm text-muted-foreground">{summary}</div> : null}
    </div>
  );
}

function ToolbarButtons({ submitLabel, resetHref, resetLabel }: Pick<DataTableToolbarProps, "submitLabel" | "resetHref" | "resetLabel">) {
  if (!submitLabel && !(resetHref && resetLabel)) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {submitLabel ? (
        <Button type="submit" variant="secondary">
          {submitLabel}
        </Button>
      ) : null}
      {resetHref && resetLabel ? (
        <a href={resetHref} className={buttonVariants({ variant: "ghost" })}>
          {resetLabel}
        </a>
      ) : null}
    </div>
  );
}
