"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logoutAction } from "@/features/auth/actions/auth-actions";
import { useCurrentTenant } from "@/features/tenant/components/current-tenant-provider";

function initials(nameOrEmail: string) {
  const parts = nameOrEmail.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

export function UserMenuShell() {
  const t = useTranslations("Shell");
  const { currentUserEmail, currentUserName, currentTenant, currentBranch } = useCurrentTenant();
  const [isPending, startTransition] = useTransition();
  const displayName = currentUserName ?? currentUserEmail ?? t("user");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("account")} className="rounded-full">
          <span className="flex size-8 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
            {initials(displayName)}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="space-y-0.5 py-2">
          <span className="block truncate text-sm font-medium text-foreground">{displayName}</span>
          {currentUserEmail ? <span className="block truncate font-normal">{currentUserEmail}</span> : null}
        </DropdownMenuLabel>
        {currentTenant ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="space-y-0.5 py-2 font-normal">
              <span className="block truncate text-foreground">{currentTenant.name}</span>
              {currentBranch ? (
                <span className="block truncate">
                  {t("branch")}: {currentBranch.name}
                </span>
              ) : null}
            </DropdownMenuLabel>
          </>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={isPending} onSelect={() => startTransition(() => logoutAction())}>
          <LogOut />
          {t("logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
