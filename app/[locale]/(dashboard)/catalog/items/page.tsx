import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ImageOff, Package } from "lucide-react";

import { DataTable } from "@/components/layout/data-table";
import { DataTableToolbar } from "@/components/layout/data-table-toolbar";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/layout/status-badge";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { ItemRowActions } from "@/features/catalog/components/item-row-actions";
import { getItemDisplayName } from "@/features/catalog/display";
import { getCatalogLookups, getSignedProductImageUrls, listItems } from "@/features/catalog/server/repository";
import type { CatalogCategoryRecord } from "@/features/catalog/types";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency, formatDate } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type ItemsPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    q?: string;
    category?: string;
    subcategory?: string;
    active?: string;
    type?: string;
    inventory?: string;
    sort?: string;
  }>;
};

function getCategoryLabel(entry: CatalogCategoryRecord | undefined, locale: Locale) {
  if (!entry) {
    return "-";
  }

  return (
    entry.name_translations[locale] ||
    entry.name_translations.en ||
    entry.name_translations.de ||
    entry.name_translations.fr ||
    "-"
  );
}

export default async function ItemsPage({ params, searchParams }: ItemsPageProps) {
  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { q, category, subcategory, active, type, inventory, sort } = (await searchParams) ?? {};
  const t = await getTranslations("Catalog.items");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const [{ categories, taxProfiles }, items] = await Promise.all([
    getCatalogLookups(currentTenant.id),
    listItems({
      tenantId: currentTenant.id,
      locale,
      search: q,
      categoryId: category,
      subcategoryId: subcategory,
      activeState: active,
      itemType: type,
      inventory,
      sort,
    }),
  ]);

  const categoryMap = new Map(categories.map((entry) => [entry.id, entry]));
  const taxProfileMap = new Map(taxProfiles.map((entry) => [entry.id, entry]));
  const topCategories = categories.filter((entry) => entry.level === "category");
  const availableSubcategories = categories.filter(
    (entry) => entry.level === "subcategory" && (!category || entry.parent_id === category),
  );
  const hasActiveFilters = Boolean(q || category || subcategory || active || type || inventory || (sort && sort !== "recent"));
  const imageUrls = await getSignedProductImageUrls(items.map((item) => item.image_path));
  const itemRows = items.map((item) => ({
    item,
    imageUrl: (item.image_path && imageUrls.get(item.image_path)) || null,
  }));

  const behaviorKeys = (item: (typeof items)[number]) =>
    [
      item.show_in_pos === false && "hiddenFromPos",
      item.is_pos_favorite && "favorite",
      item.is_daily_special && "dailySpecial",
      (item.is_weighted_item || item.requires_weight_prompt) && "weighted",
      (item.requires_serial_number || item.requires_imei) && "serial",
      item.requires_kitchen && "kitchen",
    ].filter((key): key is string => Boolean(key));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <Link href={buildLocalePath(locale, "/catalog/items/new") as Route} className={buttonVariants()}>
            {t("create")}
          </Link>
        }
      />
      <DataTableToolbar
        placeholder={t("searchPlaceholder")}
        searchValue={q}
        submitLabel={t("filters.apply")}
        summary={t("summary", { count: items.length })}
        resetHref={hasActiveFilters ? buildLocalePath(locale, "/catalog/items") : undefined}
        resetLabel={hasActiveFilters ? t("filters.reset") : undefined}
        filters={
          <>
            <Select name="category" defaultValue={category ?? ""} aria-label={t("columns.category")}>
              <option value="">{t("filters.allCategories")}</option>
              {topCategories.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {getCategoryLabel(entry, locale)}
                </option>
              ))}
            </Select>
            <Select name="subcategory" defaultValue={subcategory ?? ""} aria-label={t("columns.subcategory")}>
              <option value="">{t("filters.allSubcategories")}</option>
              {availableSubcategories.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {getCategoryLabel(entry, locale)}
                </option>
              ))}
            </Select>
            <Select name="type" defaultValue={type ?? ""} aria-label={t("columns.type")}>
              <option value="">{t("filters.allTypes")}</option>
              <option value="product">{t("itemTypes.product")}</option>
              <option value="service">{t("itemTypes.service")}</option>
              <option value="bundle">{t("itemTypes.bundle")}</option>
            </Select>
            <Select name="active" defaultValue={active ?? ""} aria-label={t("columns.state")}>
              <option value="">{t("filters.allStates")}</option>
              <option value="active">{t("states.active")}</option>
              <option value="inactive">{t("states.inactive")}</option>
            </Select>
            <Select name="inventory" defaultValue={inventory ?? ""} aria-label={t("columns.inventory")}>
              <option value="">{t("filters.allInventory")}</option>
              <option value="tracked">{t("filters.inventoryTracked")}</option>
              <option value="untracked">{t("filters.inventoryUntracked")}</option>
            </Select>
            <Select name="sort" defaultValue={sort ?? "recent"} aria-label={t("filters.sort")}>
              <option value="recent">{t("filters.sortRecent")}</option>
              <option value="name-asc">{t("filters.sortNameAsc")}</option>
              <option value="name-desc">{t("filters.sortNameDesc")}</option>
              <option value="price-asc">{t("filters.sortPriceAsc")}</option>
              <option value="price-desc">{t("filters.sortPriceDesc")}</option>
            </Select>
          </>
        }
      />
      <DataTable
        data={itemRows}
        rowKey={({ item }) => item.id}
        rowActions={({ item }) => <ItemRowActions tenantId={currentTenant.id} itemId={item.id} isActive={item.is_active} />}
        emptyState={
          <EmptyState
            icon={<Package />}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
            action={
              <Link href={buildLocalePath(locale, "/catalog/items/new") as Route} className={buttonVariants()}>
                {t("create")}
              </Link>
            }
          />
        }
        columns={[
          {
            key: "item",
            header: t("columns.item"),
            mobile: "title",
            cell: ({ item, imageUrl }) => (
              <div className="flex min-w-0 items-start gap-3">
                <div className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted text-muted-foreground">
                  {imageUrl ? (
                    <Image src={imageUrl} alt={getItemDisplayName(item, locale)} fill className="object-cover" unoptimized />
                  ) : (
                    <ImageOff className="size-4" aria-label={t("imageFallback")} />
                  )}
                </div>
                <div className="min-w-0">
                  <Link href={buildLocalePath(locale, `/catalog/items/${item.id}`) as Route} className="font-medium hover:underline">
                    {getItemDisplayName(item, locale)}
                  </Link>
                  <div className="text-sm font-normal text-muted-foreground">{item.barcode || item.unit_of_measure}</div>
                  {behaviorKeys(item).length > 0 ? (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {behaviorKeys(item).map((key) => (
                        <Badge key={key}>{t(`behavior.${key}`)}</Badge>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ),
          },
          { key: "sku", header: t("columns.sku"), className: "whitespace-nowrap", cell: ({ item }) => item.sku },
          { key: "type", header: t("columns.type"), className: "hidden xl:table-cell", cell: ({ item }) => t(`itemTypes.${item.item_type}`) },
          { key: "category", header: t("columns.category"), cell: ({ item }) => getCategoryLabel(categoryMap.get(item.category_id), locale) },
          {
            key: "subcategory",
            header: t("columns.subcategory"),
            className: "hidden 2xl:table-cell",
            mobile: "hidden",
            cell: ({ item }) => getCategoryLabel(item.subcategory_id ? categoryMap.get(item.subcategory_id) : undefined, locale),
          },
          {
            key: "price",
            header: t("columns.price"),
            align: "right",
            className: "whitespace-nowrap",
            cell: ({ item }) => formatCurrency(item.base_price, locale, "CHF"),
          },
          {
            key: "taxProfile",
            header: t("columns.taxProfile"),
            className: "hidden 2xl:table-cell",
            mobile: "hidden",
            cell: ({ item }) => taxProfileMap.get(item.tax_profile_id)?.name ?? "-",
          },
          {
            key: "inventory",
            header: t("columns.inventory"),
            className: "hidden xl:table-cell",
            cell: ({ item }) => (
              <StatusBadge
                status={item.track_inventory ? "active" : "info"}
                label={item.track_inventory ? t("inventory.tracked") : t("inventory.untracked")}
              />
            ),
          },
          {
            key: "state",
            header: t("columns.state"),
            mobile: "badge",
            cell: ({ item }) => (
              <StatusBadge status={item.is_active ? "active" : "warning"} label={item.is_active ? t("states.active") : t("states.inactive")} />
            ),
          },
          {
            key: "updatedAt",
            header: t("columns.updatedAt"),
            className: "hidden min-[1800px]:table-cell whitespace-nowrap",
            mobile: "hidden",
            cell: ({ item }) => formatDate(item.updated_at, locale),
          },
        ]}
      />
    </div>
  );
}
