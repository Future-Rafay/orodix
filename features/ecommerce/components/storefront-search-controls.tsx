"use client";

import { useRef } from "react";

import { Button } from "@/components/ui/button";

const PAGE_SIZE_STORAGE_KEY = "orodix-storefront-search-page-size";
const PAGE_SIZES = [20, 40, 60, 100] as const;

type StorefrontSearchControlsProps = {
  action: string;
  query?: string;
  sort?: string;
  stock?: string;
  limit: number;
  labels: {
    searchPlaceholder: string;
    sortFeatured: string;
    sortPriceAsc: string;
    sortPriceDesc: string;
    stockAll: string;
    stockInStock: string;
    pageSize: string;
    apply: string;
  };
};

function normalizePageSize(value: string | null, fallback: number) {
  const numericValue = Number(value);
  return PAGE_SIZES.includes(numericValue as (typeof PAGE_SIZES)[number]) ? numericValue : fallback;
}

export function StorefrontSearchControls({
  action,
  query,
  sort,
  stock,
  limit,
  labels,
}: StorefrontSearchControlsProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const pageSizeRef = useRef<HTMLSelectElement>(null);
  const pageSizeChangedRef = useRef(false);

  function handleSubmit() {
    if (pageSizeChangedRef.current || !pageSizeRef.current) {
      return;
    }

    pageSizeRef.current.value = String(normalizePageSize(window.sessionStorage.getItem(PAGE_SIZE_STORAGE_KEY), limit));
  }

  function submitFromFilterChange() {
    formRef.current?.requestSubmit();
  }

  return (
    <form
      ref={formRef}
      action={action}
      className="mt-8 grid gap-3 rounded-2xl border border-white/70 bg-white/90 p-4 shadow-sm md:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto]"
      method="get"
      onSubmit={handleSubmit}
    >
      <input type="hidden" name="page" value="1" />
      <input
        name="q"
        defaultValue={query ?? ""}
        placeholder={labels.searchPlaceholder}
        className="h-11 min-w-0 rounded-xl border border-[var(--border)] px-3 text-sm"
      />
      <select
        name="sort"
        defaultValue={sort ?? "featured"}
        aria-label={labels.sortFeatured}
        className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm"
        onChange={submitFromFilterChange}
      >
        <option value="featured">{labels.sortFeatured}</option>
        <option value="price_low_high">{labels.sortPriceAsc}</option>
        <option value="price_high_low">{labels.sortPriceDesc}</option>
      </select>
      <select
        name="stock"
        defaultValue={stock ?? ""}
        aria-label={labels.stockAll}
        className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm"
        onChange={submitFromFilterChange}
      >
        <option value="">{labels.stockAll}</option>
        <option value="in-stock">{labels.stockInStock}</option>
      </select>
      <label className="flex h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-3 text-sm text-[var(--muted-foreground)]">
        <span className="whitespace-nowrap">{labels.pageSize}</span>
        <select
          ref={pageSizeRef}
          name="limit"
          defaultValue={limit}
          className="bg-transparent text-[var(--foreground)] outline-none"
          onChange={(event) => {
            const nextPageSize = normalizePageSize(event.currentTarget.value, 20);
            window.sessionStorage.setItem(PAGE_SIZE_STORAGE_KEY, String(nextPageSize));
            pageSizeChangedRef.current = true;
            requestAnimationFrame(submitFromFilterChange);
          }}
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>
      <Button type="submit">{labels.apply}</Button>
    </form>
  );
}
