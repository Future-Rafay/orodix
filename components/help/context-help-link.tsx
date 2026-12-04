import type { Route } from "next";
import Link from "next/link";
import { CircleHelp } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { getHelpArticleTitle } from "@/features/help/content";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type ContextHelpLinkProps = {
  locale: Locale;
  articleSlug: string;
  label?: string;
  variant?: "default" | "secondary" | "ghost" | "outline";
};

export function ContextHelpLink({
  locale,
  articleSlug,
  label,
  variant = "outline",
}: ContextHelpLinkProps) {
  const title = label ?? getHelpArticleTitle(articleSlug, locale) ?? "Help";

  return (
    <Link
      href={buildLocalePath(locale, `/help/${articleSlug}`) as Route}
      title={title}
      // Article titles are full sentences: truncate instead of pushing the header past a phone screen.
      className={cn(buttonVariants({ variant, size: "sm" }), "max-w-full shrink")}
    >
      <CircleHelp className="size-4" />
      <span className="truncate">{title}</span>
    </Link>
  );
}
