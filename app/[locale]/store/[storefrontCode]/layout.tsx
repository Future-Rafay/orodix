import type { ReactNode } from "react";

import { getPublicStorefrontByCode } from "@/features/ecommerce/server/repository";
import { getStorefrontThemeStyle } from "@/features/ecommerce/storefront-theme";

type StorefrontLayoutProps = {
  children: ReactNode;
  params: Promise<{ storefrontCode: string }>;
};

/** Themes every public store page: the tenant's brand color overrides the primary token. */
export default async function StorefrontLayout({ children, params }: StorefrontLayoutProps) {
  const { storefrontCode } = await params;
  const storefront = await getPublicStorefrontByCode(storefrontCode);

  return <div style={getStorefrontThemeStyle(storefront?.theme_config)}>{children}</div>;
}
