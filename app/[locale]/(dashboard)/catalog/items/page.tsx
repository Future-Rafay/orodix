import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { SearchInput } from "@/components/layout/search-input";
import { StatusBadge } from "@/components/layout/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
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

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border bg-[var(--muted)] px-3 py-2 text-sm text-[var(--muted-foreground)]">
              {t("summary", { count: items.length })}
            </span>
            <Link href={buildLocalePath(locale, "/catalog/items/new") as Route} className={buttonVariants()}>
              {t("create")}
            </Link>
          </div>
        }
      />
      <div className="rounded-[24px] border border-white/70 bg-white/88 p-5">
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-sm font-medium text-[var(--foreground)]">{t("filters.title")}</div>
            <div className="text-sm text-[var(--muted-foreground)]">{t("summary", { count: items.length })}</div>
          </div>
          <Link href={buildLocalePath(locale, "/catalog/items/new") as Route} className={buttonVariants()}>
            {t("create")}
          </Link>
        </div>
        <form className="space-y-4" method="get">
          <div className="grid gap-3 lg:grid-cols-[minmax(18rem,1.5fr)_repeat(2,minmax(11rem,1fr))]">
            <SearchInput placeholder={t("searchPlaceholder")} defaultValue={q} className="max-w-none" />
            <Select name="category" defaultValue={category ?? ""}>
              <option value="">{t("filters.allCategories")}</option>
              {topCategories.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {getCategoryLabel(entry, locale)}
                </option>
              ))}
            </Select>
            <Select name="subcategory" defaultValue={subcategory ?? ""}>
              <option value="">{t("filters.allSubcategories")}</option>
              {availableSubcategories.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {getCategoryLabel(entry, locale)}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(10rem,1fr))_auto_auto] lg:items-center">
            <Select name="type" defaultValue={type ?? ""}>
              <option value="">{t("filters.allTypes")}</option>
              <option value="product">{t("itemTypes.product")}</option>
              <option value="service">{t("itemTypes.service")}</option>
              <option value="bundle">{t("itemTypes.bundle")}</option>
            </Select>
            <Select name="active" defaultValue={active ?? ""}>
              <option value="">{t("filters.allStates")}</option>
              <option value="active">{t("states.active")}</option>
              <option value="inactive">{t("states.inactive")}</option>
            </Select>
            <Select name="inventory" defaultValue={inventory ?? ""}>
              <option value="">{t("filters.allInventory")}</option>
              <option value="tracked">{t("filters.inventoryTracked")}</option>
              <option value="untracked">{t("filters.inventoryUntracked")}</option>
            </Select>
            <Select name="sort" defaultValue={sort ?? "recent"}>
              <option value="recent">{t("filters.sortRecent")}</option>
              <option value="name-asc">{t("filters.sortNameAsc")}</option>
              <option value="name-desc">{t("filters.sortNameDesc")}</option>
              <option value="price-asc">{t("filters.sortPriceAsc")}</option>
              <option value="price-desc">{t("filters.sortPriceDesc")}</option>
            </Select>
            <button type="submit" className={buttonVariants({ variant: "secondary" })}>
              {t("filters.apply")}
            </button>
            {hasActiveFilters ? (
              <Link href={buildLocalePath(locale, "/catalog/items") as Route} className={buttonVariants({ variant: "outline" })}>
                {t("filters.reset")}
              </Link>
            ) : null}
          </div>
        </form>
      </div>
      {items.length === 0 ? (
        <EmptyState
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Link
              href={buildLocalePath(locale, "/catalog/items/new") as Route}
              className={buttonVariants({ variant: "secondary" })}
            >
              {t("create")}
            </Link>
          }
        />
      ) : (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{t("columns.image")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.item")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.sku")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.type")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.category")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.subcategory")}</TableHeaderCell>
                <TableHeaderCell className="numeric-cell">{t("columns.price")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.taxProfile")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.inventory")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.state")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.updatedAt")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.actions")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {itemRows.map(({ item, imageUrl }) => (
                <TableRow key={item.id}>
                  <TableCell>
                    {imageUrl ? (
                      <div className="relative h-12 w-12 overflow-hidden rounded-2xl border bg-[var(--muted)]">
                        <Image src={imageUrl} alt={getItemDisplayName(item, locale)} fill className="object-cover" unoptimized />
                      </div>
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-dashed bg-[var(--muted)] text-[10px] font-semibold tracking-[0.18em] text-[var(--muted-foreground)]">
                        {t("imageFallback")}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Link href={buildLocalePath(locale, `/catalog/items/${item.id}`) as Route} className="font-medium text-[var(--primary)]">
                      {getItemDisplayName(item, locale)}
                    </Link>
                    <div className="text-sm text-[var(--muted-foreground)]">{item.barcode || item.unit_of_measure}</div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {item.show_in_pos === false ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                          {t("behavior.hiddenFromPos")}
                        </span>
                      ) : null}
                      {item.is_pos_favorite ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">
                          {t("behavior.favorite")}
                        </span>
                      ) : null}
                      {item.is_daily_special ? (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs text-rose-900">
                          {t("behavior.dailySpecial")}
                        </span>
                      ) : null}
                      {item.is_weighted_item || item.requires_weight_prompt ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-900">
                          {t("behavior.weighted")}
                        </span>
                      ) : null}
                      {item.requires_serial_number || item.requires_imei ? (
                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-900">
                          {t("behavior.serial")}
                        </span>
                      ) : null}
                      {item.requires_kitchen ? (
                        <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs text-orange-900">
                          {t("behavior.kitchen")}
                        </span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>{item.sku}</TableCell>
                  <TableCell>{t(`itemTypes.${item.item_type}`)}</TableCell>
                  <TableCell>{getCategoryLabel(categoryMap.get(item.category_id), locale)}</TableCell>
                  <TableCell>{getCategoryLabel(item.subcategory_id ? categoryMap.get(item.subcategory_id) : undefined, locale)}</TableCell>
                  <TableCell className="numeric-cell">{formatCurrency(item.base_price, locale, "CHF")}</TableCell>
                  <TableCell>{taxProfileMap.get(item.tax_profile_id)?.name ?? "-"}</TableCell>
                  <TableCell>
                    <StatusBadge
                      status={item.track_inventory ? "active" : "info"}
                      label={item.track_inventory ? t("inventory.tracked") : t("inventory.untracked")}
                    />
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      status={item.is_active ? "active" : "warning"}
                      label={item.is_active ? t("states.active") : t("states.inactive")}
                    />
                  </TableCell>
                  <TableCell>{formatDate(item.updated_at, locale)}</TableCell>
                  <TableCell>
                    <ItemRowActions tenantId={currentTenant.id} itemId={item.id} isActive={item.is_active} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrapper>
      )}
    </div>
  );
}
