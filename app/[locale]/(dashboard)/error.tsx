"use client";

import type { Route } from "next";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect } from "react";

import { EmptyState } from "@/components/layout/empty-state";
import { Button, buttonVariants } from "@/components/ui/button";

/** Any page in the admin that throws while rendering shows this instead of a blank screen. */
export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("Ui");
  const locale = useLocale();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <EmptyState
      icon={<AlertTriangle />}
      title={t("errorTitle")}
      description={error.digest ? `${t("errorDescription")} (${error.digest})` : t("errorDescription")}
      action={
        <>
          <Button onClick={reset}>{t("retry")}</Button>
          <Link href={`/${locale}/dashboard` as Route} className={buttonVariants({ variant: "outline" })}>
            {t("goToDashboard")}
          </Link>
        </>
      }
    />
  );
}
