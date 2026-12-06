import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { StorefrontSearchControls } from "@/features/ecommerce/components/storefront-search-controls";
import { getStorefrontCatalog, getStorefrontImageUrls, listStorefrontNavPublic } from "@/features/ecommerce/server/repository";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type PublicStorefrontPageProps = {
  params: Promise<{ locale: string; storefrontCode: string }>;
  searchParams: Promise<{ q?: string; sort?: string; stock?: string; page?: string; limit?: string }>;
};

export default async function PublicStorefrontPage({ params, searchParams }: PublicStorefrontPageProps) {
  const { locale: localeParam, storefrontCode } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { q, sort, stock, page, limit } = await searchParams;
  const t = await getTranslations("Ecommerce.storefront");
  const catalog = await getStorefrontCatalog({
    storefrontCode,
    locale,
    search: q,
    sort,
    inStockOnly: stock === "in-stock",
    page,
    limit,
  });

  if (!catalog) {
    notFound();
  }

  const [navigation, imageUrls] = await Promise.all([
    listStorefrontNavPublic(storefrontCode, locale),
    getStorefrontImageUrls(catalog.cards.map((card) => card.imagePath), catalog.storefront.tenant_id),
  ]);
  const basePath = buildLocalePath(locale, `/store/${storefrontCode}`);
  const searchAction = `${basePath}#results`;
  const currentSort = sort ?? "featured";
  const sortLabel =
    currentSort === "price_low_high" || currentSort === "price-asc"
      ? t("sort.priceAsc")
      : currentSort === "price_high_low" || currentSort === "price-desc"
        ? t("sort.priceDesc")
        : t("sort.featured");
  const pageHref = (targetPage: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (currentSort) params.set("sort", currentSort);
    if (stock) params.set("stock", stock);
    params.set("limit", String(catalog.limit));
    params.set("page", String(targetPage));
    return `${basePath}?${params.toString()}#results` as Route;
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="rounded-lg border border-border bg-card p-6 shadow-xs">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{catalog.storefront.code}</div>
              <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-foreground">{catalog.storefront.name}</h1>
              <p className="max-w-2xl text-base leading-7 text-muted-foreground">{t("intro")}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={buildLocalePath(locale, `/store/${storefrontCode}/cart`) as Route} className={buttonVariants()}>{t("cart")}</Link>
              <Link href={buildLocalePath(locale, `/store/${storefrontCode}/search`) as Route} className={buttonVariants({ variant: "secondary" })}>{t("search")}</Link>
            </div>
          </div>
        </header>

        <nav className="mt-6 flex flex-wrap gap-2">
          {navigation.map((node) => (
            <Link
              key={node.id}
              href={node.type === "category" ? buildLocalePath(locale, `/store/${storefrontCode}/category/${node.targetRef}`) : buildLocalePath(locale, `/store/${storefrontCode}`)}
              className="rounded-full border border-border bg-card px-4 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent"
            >
              {node.label}
            </Link>
          ))}
        </nav>

        <StorefrontSearchControls
          action={searchAction}
          query={q}
          sort={currentSort}
          stock={stock}
          limit={catalog.limit}
          labels={{
            searchPlaceholder: t("searchPlaceholder"),
            sortFeatured: t("sort.featured"),
            sortPriceAsc: t("sort.priceAsc"),
            sortPriceDesc: t("sort.priceDesc"),
            stockAll: t("stock.all"),
            stockInStock: t("stock.inStock"),
            pageSize: t("pageSize"),
            apply: t("apply"),
          }}
        />

        <section id="results" className="mt-8 scroll-mt-6 space-y-5">
          <div className="flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>
              {t("resultSummary", {
                count: catalog.cards.length,
                total: catalog.total,
                page: catalog.page,
                totalPages: catalog.totalPages,
              })}
            </p>
            <p className="font-medium text-foreground">{t("currentSort", { sort: sortLabel })}</p>
          </div>
          {catalog.cards.length === 0 ? (
            <div className="rounded-md border border-dashed border-border-strong bg-card p-8 text-center">
              <h2 className="text-xl font-semibold text-foreground">{t("emptyTitle")}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{t("emptyDescription")}</p>
            </div>
          ) : null}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {catalog.cards.map((card) => (
            <Card key={card.publicationId} className="overflow-hidden rounded-md">
              {card.imagePath && imageUrls.get(card.imagePath) ? (
                <Link href={buildLocalePath(locale, `/store/${storefrontCode}/product/${card.slug}`) as Route} tabIndex={-1} aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URL, expires hourly */}
                  <img src={imageUrls.get(card.imagePath)} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                </Link>
              ) : null}
              <CardHeader className="pb-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="text-lg leading-6 text-foreground">
                      <Link
                        href={buildLocalePath(locale, `/store/${storefrontCode}/product/${card.slug}`) as Route}
                        aria-label={t("viewProductNamed", { title: card.title })}
                        className="hover:text-primary"
                      >
                        {card.title}
                      </Link>
                    </CardTitle>
                    <CardDescription>{card.categoryLabel || card.sku}</CardDescription>
                  </div>
                  {card.featuredRank !== null ? (
                    <span className="shrink-0 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">{t("featuredBadge")}</span>
                  ) : card.badge ? (
                    <span className="shrink-0 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">{card.badge}</span>
                  ) : null}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <Link
                  href={buildLocalePath(locale, `/store/${storefrontCode}/product/${card.slug}`) as Route}
                  aria-label={t("viewProductNamed", { title: card.title })}
                  className="block rounded-md bg-accent p-6 text-sm leading-6 text-muted-foreground transition-colors hover:bg-accent"
                >
                  {card.shortDescription || t("productFallback")}
                </Link>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-2xl font-semibold text-foreground">{card.price} {card.currencyCode}</div>
                    <div className="text-sm text-muted-foreground">{card.availabilityLabel}</div>
                  </div>
                  <Link href={buildLocalePath(locale, `/store/${storefrontCode}/product/${card.slug}`) as Route} className={buttonVariants({ size: "sm" })}>
                    {t("viewProduct")}
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
          </div>
          <nav className="flex flex-wrap items-center justify-center gap-2 pt-2" aria-label={t("paginationLabel")}>
            <Link
              href={pageHref(1)}
              aria-disabled={catalog.page === 1}
              className={buttonVariants({ variant: "outline", size: "sm", className: catalog.page === 1 ? "pointer-events-none opacity-50" : "" })}
            >
              {t("pagination.first")}
            </Link>
            <Link
              href={pageHref(Math.max(1, catalog.page - 1))}
              aria-disabled={catalog.page === 1}
              className={buttonVariants({ variant: "outline", size: "sm", className: catalog.page === 1 ? "pointer-events-none opacity-50" : "" })}
            >
              {t("pagination.previous")}
            </Link>
            <span className="px-3 text-sm font-medium text-foreground">
              {t("pageIndicator", { page: catalog.page, totalPages: catalog.totalPages })}
            </span>
            <Link
              href={pageHref(Math.min(catalog.totalPages, catalog.page + 1))}
              aria-disabled={!catalog.hasMore}
              className={buttonVariants({ variant: "outline", size: "sm", className: !catalog.hasMore ? "pointer-events-none opacity-50" : "" })}
            >
              {t("pagination.next")}
            </Link>
            <Link
              href={pageHref(catalog.totalPages)}
              aria-disabled={catalog.totalPages <= 1 || catalog.page === catalog.totalPages}
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className: catalog.totalPages <= 1 || catalog.page === catalog.totalPages ? "pointer-events-none opacity-50" : "",
              })}
            >
              {t("pagination.last")}
            </Link>
          </nav>
        </section>
      </div>
    </div>
  );
}
