import type { ReactNode } from "react";

import { PublicSiteFooter } from "@/components/marketing/public-site-footer";
import { PublicSiteHeader } from "@/components/marketing/public-site-header";
import { marketingContent } from "@/features/marketing/content";
import { getServerAuthSession } from "@/lib/auth/session";
import type { Locale } from "@/lib/i18n";

type MarketingPageShellProps = {
  locale: Locale;
  children: ReactNode;
};

export async function MarketingPageShell({ locale, children }: MarketingPageShellProps) {
  const content = marketingContent[locale];
  const authState = await getServerAuthSession();

  return (
    <div className="min-h-screen">
      <PublicSiteHeader locale={locale} nav={content.nav} isAuthenticated={authState.isAuthenticated} />
      <main>{children}</main>
      <PublicSiteFooter locale={locale} footer={content.footer} nav={content.nav} />
    </div>
  );
}
