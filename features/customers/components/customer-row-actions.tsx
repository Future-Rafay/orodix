"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { toggleCustomerActiveAction } from "@/features/customers/actions/customer-actions";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

type CustomerRowActionsProps = {
  tenantId: string;
  customerId: string;
  isActive: boolean;
};

export function CustomerRowActions({ tenantId, customerId, isActive }: CustomerRowActionsProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Customers.list");
  const common = useTranslations("Customers.common");
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={buildLocalePath(locale, `/customers/${customerId}`)} className="text-sm font-medium text-[var(--primary)]">
        {t("actions.view")}
      </Link>
      <Link href={buildLocalePath(locale, `/customers/${customerId}/edit`)} className="text-sm font-medium text-[var(--primary)]">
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
            const result = await toggleCustomerActiveAction({
              locale,
              tenantId,
              customerId,
              isActive: !isActive,
            });
            if (result?.status === "error") {
              setServerMessage(result.message);
            }
          })
        }
      >
        {isPending ? t("actions.updating") : isActive ? t("actions.deactivate") : t("actions.activate")}
      </Button>
      {serverMessage ? <p className="basis-full text-sm text-[var(--danger)]">{common(`messages.${serverMessage}`)}</p> : null}
    </div>
  );
}
