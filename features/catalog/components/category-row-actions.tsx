"use client";

import type { Route } from "next";
import Link from "next/link";
import { MoreHorizontal, Pencil, Power, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { deleteCategoryAction, toggleCategoryActiveAction } from "@/features/catalog/actions/catalog-actions";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";

type CategoryRowActionsProps = {
  tenantId: string;
  categoryId: string;
  isActive: boolean;
};

export function CategoryRowActions({ tenantId, categoryId, isActive }: CategoryRowActionsProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Catalog.categories.actions");
  const ui = useTranslations("Ui");
  const [message, setMessage] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const run = (action: () => Promise<{ ok: boolean; error?: string } | undefined | void>) =>
    startTransition(async () => {
      setMessage(null);
      const result = await action();
      if (result && !result.ok) {
        setMessage(result.error ?? null);
      }
    });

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
            <Link href={buildLocalePath(locale, `/catalog/categories/${categoryId}/edit`) as Route}>
              <Pencil />
              {t("edit")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => run(() => toggleCategoryActiveAction({ locale, tenantId, categoryId, isActive: !isActive }))}
          >
            <Power />
            {isPending ? t("updating") : isActive ? t("deactivate") : t("activate")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirmOpen(true)}>
            <Trash2 />
            {t("delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("delete")}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteConfirm")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{ui("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => run(() => deleteCategoryAction({ locale, tenantId, categoryId }))}>
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {message ? <p className="text-sm text-danger">{message}</p> : null}
    </div>
  );
}
