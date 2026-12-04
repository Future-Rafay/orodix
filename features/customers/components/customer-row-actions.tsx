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
import { toggleCustomerActiveAction } from "@/features/customers/actions/customer-actions";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";

type CustomerRowActionsProps = {
  tenantId: string;
  customerId: string;
  isActive: boolean;
};

export function CustomerRowActions({ tenantId, customerId, isActive }: CustomerRowActionsProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("Customers.list");
  const common = useTranslations("Customers.common");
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
            <Link href={buildLocalePath(locale, `/customers/${customerId}`) as Route}>
              <Eye />
              {t("actions.view")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={buildLocalePath(locale, `/customers/${customerId}/edit`) as Route}>
              <Pencil />
              {t("actions.edit")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() =>
              startTransition(async () => {
                setServerMessage(null);
                const result = await toggleCustomerActiveAction({ locale, tenantId, customerId, isActive: !isActive });
                if (result?.status === "error") {
                  setServerMessage(result.message);
                }
              })
            }
          >
            <Power />
            {isPending ? t("actions.updating") : isActive ? t("actions.deactivate") : t("actions.activate")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {serverMessage ? <p className="text-sm text-danger">{common(`messages.${serverMessage}`)}</p> : null}
    </div>
  );
}
