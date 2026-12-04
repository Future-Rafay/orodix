"use client";

import type { Route } from "next";
import Link from "next/link";
import { Eye, MoreHorizontal, Pencil, Power } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toggleItemActiveAction } from "@/features/catalog/actions/catalog-actions";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";

type ItemRowActionsProps = {
  tenantId: string;
  itemId: string;
  isActive: boolean;
};

export function ItemRowActions({ tenantId, itemId, isActive }: ItemRowActionsProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Catalog.items");
  const common = useTranslations("Catalog.common");
  const ui = useTranslations("Ui");
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-col items-end gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={ui("moreActions")} disabled={isPending}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem asChild>
            <Link href={buildLocalePath(locale, `/catalog/items/${itemId}`) as Route}>
              <Eye />
              {t("actions.view")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={buildLocalePath(locale, `/catalog/items/${itemId}/edit`) as Route}>
              <Pencil />
              {t("actions.edit")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() =>
              startTransition(async () => {
                setServerMessage(null);
                const result = await toggleItemActiveAction({ locale, tenantId, itemId, isActive: !isActive });
                if (result && !result.ok) {
                  setServerMessage(result.error);
                }
              })
            }
          >
            <Power />
            {isPending ? t("actions.updating") : isActive ? t("actions.deactivate") : t("actions.activate")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {serverMessage ? (
        <p className="text-sm text-danger">{serverMessage === "validation" ? common("messages.validation") : serverMessage}</p>
      ) : null}
    </div>
  );
}
