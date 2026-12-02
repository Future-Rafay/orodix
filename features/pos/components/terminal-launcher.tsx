"use client";

import { useMemo, useState } from "react";
import type { Route } from "next";
import Link from "next/link";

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
  const [terminalId, setTerminalId] = useState(terminals[0]?.id ?? "");
  const launchHref = useMemo(() => {
    if (!terminalId) {
      return buildLocalePath(locale, "/pos/register");
    }

    return buildLocalePath(locale, `/pos/register?terminalId=${terminalId}`);
  }, [locale, terminalId]);

  return (
    <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_auto]">
      <Select value={terminalId} onChange={(event) => setTerminalId(event.target.value)}>
        {terminals.map((terminal) => (
          <option key={terminal.id} value={terminal.id}>
            {terminal.name} - {terminal.code} - {terminal.branch?.name ?? "Unassigned branch"}
          </option>
        ))}
      </Select>
      <Link href={launchHref as Route} className={buttonVariants({ variant: "secondary" })}>
        Open Register
      </Link>
      <Link
        href={launchHref as Route}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonVariants()}
      >
        Open POS Register
      </Link>
    </div>
  );
}
