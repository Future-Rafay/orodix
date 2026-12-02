import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { PageHeader } from "@/components/layout/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { publishStorefrontItemAction } from "@/features/ecommerce/actions";
import { listItems } from "@/features/catalog/server/repository";
import { listStorefrontPublications, getStorefrontById } from "@/features/ecommerce/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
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

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description", { name: storefront.name })} />
      <DataTableToolbar placeholder={t("searchPlaceholder")} searchValue={q} submitLabel={t("apply")} />
      <TableWrapper>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>{t("columns.item")}</TableHeaderCell>
              <TableHeaderCell>{t("columns.status")}</TableHeaderCell>
              <TableHeaderCell>{t("columns.price")}</TableHeaderCell>
              <TableHeaderCell>{t("columns.slug")}</TableHeaderCell>
              <TableHeaderCell>{t("columns.action")}</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item) => {
              const publication = publicationMap.get(item.id);
              return (
                <TableRow key={item.id}>
                  <TableCell>
                    <div className="font-medium">{item.name_translations[locale] ?? item.name_translations.en}</div>
                    <div className="text-sm text-[var(--muted-foreground)]">{item.sku}</div>
                  </TableCell>
                  <TableCell>{publication?.status ?? t("draft")}</TableCell>
                  <TableCell>{item.base_price}</TableCell>
                  <TableCell>{publication?.seo_slug ?? item.sku.toLowerCase()}</TableCell>
                  <TableCell>
                    <form action={publishStorefrontItemAction} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="locale" value={locale} />
                      <input type="hidden" name="tenantId" value={currentTenant.id} />
                      <input type="hidden" name="storefrontId" value={storefront.id} />
                      <input type="hidden" name="itemId" value={item.id} />
                      <input type="hidden" name="status" value={publication?.status === "published" ? "unpublished" : "published"} />
                      <Input name="seoSlug" defaultValue={publication?.seo_slug ?? item.sku.toLowerCase()} className="max-w-52" />
                      <Input name="categorySlug" defaultValue={publication?.storefront_category_slug ?? ""} className="max-w-40" />
                      <Button type="submit" size="sm">{publication?.status === "published" ? t("unpublish") : t("publish")}</Button>
                    </form>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableWrapper>
    </div>
  );
}
