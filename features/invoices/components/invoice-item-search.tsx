"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";

import { Input } from "@/components/ui/input";
import { getItemDisplayName, getItemSearchScore } from "@/features/catalog/display";
import type { ItemRecord } from "@/features/catalog/types";
import type { Locale } from "@/lib/i18n";

type InvoiceItemSearchProps = {
  items: ItemRecord[];
  locale: Locale;
  placeholder: string;
  selectedItemId?: string | null;
  onSelect: (item: ItemRecord | null) => void;
};

export function InvoiceItemSearch({
  items,
  locale,
  placeholder,
  selectedItemId,
  onSelect,
}: InvoiceItemSearchProps) {
  const t = useTranslations("Invoices.editor.entitySearch");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selectedItem = items.find((entry) => entry.id === selectedItemId) ?? null;
  const [query, setQuery] = useState(() =>
    selectedItem ? `${selectedItem.sku} - ${getItemDisplayName(selectedItem, locale)}` : "",
  );
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedQuery(query), 150);
    return () => window.clearTimeout(handle);
  }, [query]);

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const results = useMemo(() => {
    const normalized = debouncedQuery.trim().toLowerCase();

    if (!normalized) {
      return items.slice(0, 8);
    }

    return [...items]
      .filter((item) => getItemSearchScore(item, locale, normalized) < 3)
      .sort((left, right) => {
        const scoreDelta = getItemSearchScore(left, locale, normalized) - getItemSearchScore(right, locale, normalized);
        if (scoreDelta !== 0) return scoreDelta;
        return left.sku.localeCompare(right.sku);
      })
      .slice(0, 8);
  }, [debouncedQuery, items, locale]);

  function commitSelection(item: ItemRecord | null) {
    onSelect(item);
    setIsOpen(false);
    setActiveIndex(0);
    setQuery(item ? `${item.sku} - ${getItemDisplayName(item, locale)}` : "");
  }

  return (
    <div ref={rootRef} className="relative">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
        <Input
          value={query}
          className="pl-9"
          placeholder={placeholder}
          onFocus={() => setIsOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setIsOpen(true);
            setActiveIndex(0);
          }}
          onKeyDown={(event) => {
            if (!isOpen && (event.key === "ArrowDown" || event.key === "Enter")) {
              setIsOpen(true);
              return;
            }

            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActiveIndex((current) => Math.min(current + 1, Math.max(results.length - 1, 0)));
            }

            if (event.key === "ArrowUp") {
              event.preventDefault();
              setActiveIndex((current) => Math.max(current - 1, 0));
            }

            if (event.key === "Enter" && results[activeIndex]) {
              event.preventDefault();
              commitSelection(results[activeIndex]);
            }

            if (event.key === "Escape") {
              setIsOpen(false);
            }
          }}
        />
      </div>

      {isOpen ? (
        <div className="absolute z-20 mt-2 w-full rounded-2xl border border-[var(--border)] bg-white p-2 shadow-lg">
          {!debouncedQuery.trim() ? (
            <p className="px-3 py-2 text-sm text-[var(--muted-foreground)]">{t("typeToSearch")}</p>
          ) : null}
          {debouncedQuery.trim() && results.length === 0 ? (
            <p className="px-3 py-2 text-sm text-[var(--muted-foreground)]">{t("empty")}</p>
          ) : null}
          <div className="space-y-1">
            {results.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={`flex w-full items-start justify-between rounded-xl px-3 py-2 text-left text-sm ${
                  index === activeIndex ? "bg-[var(--muted)]" : "hover:bg-[var(--muted)]"
                }`}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => commitSelection(item)}
              >
                <span>
                  <span className="block font-medium">{getItemDisplayName(item, locale)}</span>
                  <span className="block text-[var(--muted-foreground)]">
                    {item.sku}
                    {item.barcode ? ` · ${item.barcode}` : ""}
                  </span>
                </span>
                <span className="text-xs text-[var(--muted-foreground)]">{item.item_type}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
