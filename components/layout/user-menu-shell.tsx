"use client";

import { LogOut, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { logoutAction } from "@/features/auth/actions/auth-actions";
import { useCurrentTenant } from "@/features/tenant/components/current-tenant-provider";

export function UserMenuShell() {
  const t = useTranslations("Shell");
  const { currentUserEmail, currentUserName } = useCurrentTenant();

  return (
    <form action={logoutAction} className="hidden items-center gap-2 md:flex">
      <div className="flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-white px-3 py-2 text-sm">
        <UserRound className="size-4" />
        <div className="leading-tight">
          <div className="font-medium">{currentUserName ?? t("user")}</div>
          <div className="text-xs text-[var(--muted-foreground)]">{currentUserEmail ?? "-"}</div>
        </div>
      </div>
      <Button type="submit" variant="outline" size="sm">
        <LogOut className="size-4" />
        {t("logout")}
      </Button>
    </form>
  );
}
