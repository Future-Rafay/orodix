"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { toggleItemActiveAction } from "@/features/catalog/actions/catalog-actions";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

type ItemRowActionsProps = {
  tenantId: string;
  itemId: string;
  isActive: boolean;
};

export function ItemRowActions({ tenantId, itemId, isActive }: ItemRowActionsProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Catalog.items");
  const common = useTranslations("Catalog.common");
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={buildLocalePath(locale, `/catalog/items/${itemId}`)} className="text-sm font-medium text-[var(--primary)]">
        {t("actions.view")}
      </Link>
      <Link href={buildLocalePath(locale, `/catalog/items/${itemId}/edit`)} className="text-sm font-medium text-[var(--primary)]">
        {t("actions.edit")}
      </Link>
      <Button
        type="button"
        variant="ghost"
        className="h-auto px-0 py-0 text-sm font-medium"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            setServerMessage(null);
            const result = await toggleItemActiveAction({
              locale,
              tenantId,
              itemId,
              isActive: !isActive,
            });
            if (result && !result.ok) {
              setServerMessage(result.error);
            }
          })
        }
      >
        {isPending ? t("actions.updating") : isActive ? t("actions.deactivate") : t("actions.activate")}
      </Button>
      {serverMessage ? <p className="basis-full text-sm text-[var(--danger)]">{serverMessage === "validation" ? common("messages.validation") : serverMessage}</p> : null}
    </div>
  );
}
