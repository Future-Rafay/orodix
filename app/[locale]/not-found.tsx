import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { buttonVariants } from "@/components/ui/button";
import { appRoutes } from "@/lib/routes";
import { cn } from "@/lib/utils";

type NotFoundPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function NotFoundPage({ params }: NotFoundPageProps) {
  const locale = (await params)?.locale ?? "en";
  const t = await getTranslations("NotFound");

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-lg rounded-[28px] border bg-white/92 p-8 text-center shadow-panel">
        <div className="mx-auto mb-5 flex size-16 items-center justify-center rounded-2xl bg-[var(--muted)] text-xl font-semibold">
          404
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted-foreground)]">
          {t("description")}
        </p>
        <Link
          href={appRoutes.dashboard(locale) as Route}
          className={cn(buttonVariants(), "mt-6")}
        >
          {t("action")}
        </Link>
      </div>
    </div>
  );
}
