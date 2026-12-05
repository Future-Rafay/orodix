import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Package } from "lucide-react";

import { DataTable } from "@/components/layout/data-table";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { publishStorefrontItemAction } from "@/features/ecommerce/actions";
import { listItems } from "@/features/catalog/server/repository";
import { listStorefrontPublications, getStorefrontById } from "@/features/ecommerce/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type StorefrontProductsPageProps = {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ q?: string }>;
};

export default async function StorefrontProductsPage({ params, searchParams }: StorefrontProductsPageProps) {
  const { locale: localeParam, id } = await params;
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Ecommerce.admin.products");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const storefront = await getStorefrontById(currentTenant.id, id);
  if (!storefront) notFound();
  const q = (await searchParams).q;

  const [items, publications] = await Promise.all([
    listItems({ tenantId: currentTenant.id, locale, search: q }),
    listStorefrontPublications(currentTenant.id, storefront.id),
  ]);

  const publicationMap = new Map(publications.map((entry) => [entry.item_id, entry]));
  const rows = items.map((item) => ({ item, publication: publicationMap.get(item.id) }));

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: buildLocalePath(locale, `/storefronts/${storefront.id}`), label: storefront.name }}
        title={t("title")}
        description={t("description", { name: storefront.name })}
      />
      <DataTableToolbar placeholder={t("searchPlaceholder")} searchValue={q} submitLabel={t("apply")} />
      <DataTable
        data={rows}
        rowKey={({ item }) => item.id}
        emptyState={<EmptyState icon={<Package />} title={t("emptyTitle")} description={t("emptyDescription")} />}
        columns={[
          {
            key: "item",
            header: t("columns.item"),
            mobile: "title",
            cell: ({ item }) => (
              <div className="min-w-0">
                <div className="font-medium">{item.name_translations[locale] ?? item.name_translations.en}</div>
                <div className="text-sm font-normal text-muted-foreground">{item.sku}</div>
              </div>
            ),
          },
          {
            key: "status",
            header: t("columns.status"),
            mobile: "badge",
            cell: ({ publication }) => {
              const status = publication?.status ?? "draft";
              return (
                <StatusBadge
                  status={status === "published" ? "active" : "inactive"}
                  label={t.has(`statuses.${status}`) ? t(`statuses.${status}`) : status}
                />
              );
            },
          },
          {
            key: "price",
            header: t("columns.price"),
            align: "right",
            className: "whitespace-nowrap",
            cell: ({ item }) => formatCurrency(Number(item.base_price), locale, storefront.currency_code),
          },
          {
            key: "slug",
            header: t("columns.slug"),
            className: "hidden xl:table-cell",
            mobile: "hidden",
            cell: ({ item, publication }) => publication?.seo_slug ?? item.sku.toLowerCase(),
          },
          {
            key: "action",
            header: t("columns.action"),
            cell: ({ item, publication }) => (
              <form action={publishStorefrontItemAction} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="tenantId" value={currentTenant.id} />
                <input type="hidden" name="storefrontId" value={storefront.id} />
                <input type="hidden" name="itemId" value={item.id} />
                <input type="hidden" name="status" value={publication?.status === "published" ? "unpublished" : "published"} />
                <Input
                  name="seoSlug"
                  aria-label={t("fields.seoSlug")}
                  defaultValue={publication?.seo_slug ?? item.sku.toLowerCase()}
                  className="w-full sm:max-w-52"
                />
                <Input
                  name="categorySlug"
                  aria-label={t("fields.categorySlug")}
                  placeholder={t("fields.categorySlug")}
                  defaultValue={publication?.storefront_category_slug ?? ""}
                  className="w-full sm:max-w-40"
                />
                <Button type="submit" size="sm" variant={publication?.status === "published" ? "outline" : "default"}>
                  {publication?.status === "published" ? t("unpublish") : t("publish")}
                </Button>
              </form>
            ),
          },
        ]}
      />
    </div>
  );
}
