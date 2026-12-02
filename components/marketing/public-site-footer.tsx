import type { Route } from "next";
import Link from "next/link";

import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import type { marketingContent } from "@/features/marketing/content";
import { buildLocalePath } from "@/lib/auth/paths";
import type { Locale } from "@/lib/i18n";

type PublicSiteFooterProps = {
  locale: Locale;
  footer: (typeof marketingContent)[Locale]["footer"];
  nav: (typeof marketingContent)[Locale]["nav"];
};

export function PublicSiteFooter({ locale, footer, nav }: PublicSiteFooterProps) {
  return (
    <footer className="border-t border-white/70 bg-white/70 px-4 py-10">
      <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-[#10263f] text-sm font-bold text-white">
              OX
            </span>
            <span className="text-lg font-semibold">Orodix</span>
          </div>
          <p className="max-w-sm text-sm leading-6 text-[var(--muted-foreground)]">
            Unified commerce operations for invoicing, POS, ecommerce, inventory, and reporting.
          </p>
          <LocaleSwitcher />
        </div>
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{footer.product}</h2>
          <Link className="block text-[var(--muted-foreground)]" href={buildLocalePath(locale, "/features") as Route}>
            {nav.features}
          </Link>
          <Link className="block text-[var(--muted-foreground)]" href={buildLocalePath(locale, "/pricing") as Route}>
            {nav.pricing}
          </Link>
          <Link className="block text-[var(--muted-foreground)]" href={buildLocalePath(locale, "/help") as Route}>
            {nav.help}
          </Link>
        </div>
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{footer.contact}</h2>
          <p className="text-[var(--muted-foreground)]">hello@orodix.local</p>
        </div>
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{footer.legal}</h2>
          <p className="text-[var(--muted-foreground)]">Privacy</p>
          <p className="text-[var(--muted-foreground)]">Terms</p>
        </div>
      </div>
    </footer>
  );
}
