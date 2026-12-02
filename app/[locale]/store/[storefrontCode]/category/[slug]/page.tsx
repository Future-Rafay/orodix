import { notFound } from "next/navigation";

import PublicStorefrontPage from "@/app/[locale]/store/[storefrontCode]/page";
import { getStorefrontCatalog } from "@/features/ecommerce/server/repository";

type PublicCategoryPageProps = {
  params: Promise<{ locale: string; storefrontCode: string; slug: string }>;
  searchParams: Promise<{ q?: string; sort?: string; stock?: string }>;
};

export default async function PublicCategoryPage(props: PublicCategoryPageProps) {
  const { locale, storefrontCode, slug } = await props.params;
  const existing = await getStorefrontCatalog({
    storefrontCode,
    locale: (locale as "en" | "de" | "fr") ?? "en",
    categorySlug: slug,
  });

  if (!existing) {
    notFound();
  }

  return <PublicStorefrontPage params={Promise.resolve({ locale, storefrontCode })} searchParams={props.searchParams} />;
}
