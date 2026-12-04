import type { Route } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PaginationProps = {
  page: number;
  pageSize: number;
  total: number;
  /** Builds the link for a page, keeping the current filters in the URL. */
  hrefFor: (page: number) => string;
};

/** URL-driven pager for server-rendered lists (?page=N). */
export function Pagination({ page, pageSize, total, hrefFor }: PaginationProps) {
  const t = useTranslations("Ui");
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pages);
  const from = total === 0 ? 0 : (current - 1) * pageSize + 1;
  const to = Math.min(current * pageSize, total);
  const linkClass = (disabled: boolean) =>
    cn(buttonVariants({ variant: "outline", size: "sm" }), disabled && "pointer-events-none opacity-50");

  return (
    <nav className="flex items-center justify-between gap-3 text-sm text-muted-foreground" aria-label={t("pageOf", { page: current, pages })}>
      <p className="tabular-nums">{t("showing", { from, to, total })}</p>
      <div className="flex items-center gap-2">
        <Link href={hrefFor(current - 1) as Route} aria-disabled={current <= 1} tabIndex={current <= 1 ? -1 : undefined} className={linkClass(current <= 1)}>
          <ChevronLeft />
          <span className="hidden sm:inline">{t("previous")}</span>
        </Link>
        <span className="hidden tabular-nums sm:inline">{t("pageOf", { page: current, pages })}</span>
        <Link href={hrefFor(current + 1) as Route} aria-disabled={current >= pages} tabIndex={current >= pages ? -1 : undefined} className={linkClass(current >= pages)}>
          <span className="hidden sm:inline">{t("next")}</span>
          <ChevronRight />
        </Link>
      </div>
    </nav>
  );
}
