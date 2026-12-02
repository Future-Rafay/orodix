"use client";

import type { Route } from "next";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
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
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={buildLocalePath(locale, `/catalog/categories/${categoryId}/edit`) as Route} className={buttonVariants({ variant: "outline", size: "sm" })}>
        {t("edit")}
      </Link>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            setMessage(null);
            const result = await toggleCategoryActiveAction({
              locale,
              tenantId,
              categoryId,
              isActive: !isActive,
            });
            if (result && !result.ok) {
              setMessage(result.error);
            }
          })
        }
      >
        {isPending ? t("updating") : isActive ? t("deactivate") : t("activate")}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={isPending}
        onClick={() => {
          if (!window.confirm(t("deleteConfirm"))) {
            return;
          }

          startTransition(async () => {
            setMessage(null);
            const result = await deleteCategoryAction({ locale, tenantId, categoryId });
            if (result && !result.ok) {
              setMessage(result.error);
            }
          });
        }}
      >
        {t("delete")}
      </Button>
      {message ? <p className="basis-full text-sm text-[var(--danger)]">{message}</p> : null}
    </div>
  );
}
