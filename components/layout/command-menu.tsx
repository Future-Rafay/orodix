"use client";

import type { Route } from "next";
import { CornerDownLeft, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { navIcons } from "@/components/layout/nav-icons";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Locale } from "@/lib/i18n";
import { navigationGroups } from "@/lib/navigation";
import { withLocale } from "@/lib/routes";
import { cn } from "@/lib/utils";

type CommandMenuProps = {
  locale: Locale;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Ctrl/Cmd+K: jump to any page by typing part of its name or its section. */
export function CommandMenu({ locale, open, onOpenChange }: CommandMenuProps) {
  const t = useTranslations();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const entries = useMemo(
    () =>
      navigationGroups.flatMap((group) =>
        group.items.map((item) => ({ ...item, label: t(item.labelKey), groupLabel: t(group.labelKey) })),
      ),
    [t],
  );
  const needle = query.trim().toLowerCase();
  const results = needle
    ? entries.filter((entry) => `${entry.label} ${entry.groupLabel}`.toLowerCase().includes(needle))
    : entries;
  const active = Math.min(cursor, Math.max(results.length - 1, 0));

  function go(href: string) {
    onOpenChange(false);
    router.push(withLocale(locale, href) as Route);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        setQuery("");
        setCursor(0);
      }}
    >
      <DialogContent showCloseButton={false} className="top-[15%] max-w-xl translate-y-0 gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">{t("Shell.search")}</DialogTitle>
        <DialogDescription className="sr-only">{t("Shell.searchPlaceholder")}</DialogDescription>
        <div className="flex items-center gap-2 border-b border-border px-4">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            placeholder={t("Shell.searchPlaceholder")}
            aria-label={t("Shell.searchPlaceholder")}
            className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            onChange={(event) => {
              setQuery(event.target.value);
              setCursor(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setCursor((active + 1) % Math.max(results.length, 1));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setCursor((active - 1 + results.length) % Math.max(results.length, 1));
              } else if (event.key === "Enter" && results[active]) {
                event.preventDefault();
                go(results[active].href);
              }
            }}
          />
        </div>
        <ul role="listbox" className="max-h-[50dvh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-muted-foreground">{t("Shell.noResults")}</li>
          ) : (
            results.map((entry, index) => {
              const Icon = navIcons[entry.icon];
              return (
                <li
                  key={entry.href}
                  role="option"
                  aria-selected={index === active}
                  className={cn(
                    "flex h-10 cursor-pointer items-center gap-3 rounded-md px-3 text-sm",
                    index === active ? "bg-muted" : "",
                  )}
                  onMouseMove={() => setCursor(index)}
                  onClick={() => go(entry.href)}
                >
                  <Icon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="flex-1 truncate">{entry.label}</span>
                  <span className="text-xs text-muted-foreground">{entry.groupLabel}</span>
                  {index === active ? <CornerDownLeft className="size-3.5 text-muted-foreground" /> : null}
                </li>
              );
            })
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
