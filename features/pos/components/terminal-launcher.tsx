"use client";

import { useMemo, useState } from "react";
import type { Route } from "next";
import Link from "next/link";
import { SquareArrowOutUpRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import type { PosTerminalManagementEntry } from "@/features/pos/types";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";

type TerminalLauncherProps = {
  locale: Locale;
  terminals: PosTerminalManagementEntry[];
};

export function TerminalLauncher({ locale, terminals }: TerminalLauncherProps) {
  const t = useTranslations("POS.hub");
  const [terminalId, setTerminalId] = useState(terminals[0]?.id ?? "");
  const launchHref = useMemo(() => {
    if (!terminalId) {
      return buildLocalePath(locale, "/pos/register");
    }

    return buildLocalePath(locale, `/pos/register?terminalId=${terminalId}`);
  }, [locale, terminalId]);

  return (
    <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_auto]">
      <Select aria-label={t("terminalLabel")} value={terminalId} onChange={(event) => setTerminalId(event.target.value)}>
        {terminals.map((terminal) => (
          <option key={terminal.id} value={terminal.id}>
            {terminal.name} - {terminal.code} - {terminal.branch?.name ?? t("unassignedBranch")}
          </option>
        ))}
      </Select>
      <Link href={launchHref as Route} className={buttonVariants()}>
        {t("openRegister")}
      </Link>
      <Link
        href={launchHref as Route}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonVariants({ variant: "outline" })}
      >
        <SquareArrowOutUpRight />
        {t("openNewTab")}
      </Link>
    </div>
  );
}
