import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCatalogLookups, getItemById, getSignedProductImageUrl } from "@/features/catalog/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { formatCurrency, formatDate } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";

type ItemDetailPageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function ItemDetailPage({ params }: ItemDetailPageProps) {
  const { locale: localeParam = "en", id } = (await params) ?? {};
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const t = await getTranslations("Catalog.items.detail");
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const [{ categories, taxProfiles }, item] = await Promise.all([
    getCatalogLookups(currentTenant.id),
    getItemById(currentTenant.id, id),
  ]);

  if (!item) {
    notFound();
  }

  const imageUrl = await getSignedProductImageUrl(item.image_path);
  const categoryMap = new Map(categories.map((entry) => [entry.id, entry]));
  const taxProfileMap = new Map(taxProfiles.map((entry) => [entry.id, entry]));
  const categoryLabel =
    categoryMap.get(item.category_id)?.name_translations[locale] ||
    categoryMap.get(item.category_id)?.name_translations.en ||
    "-";
  const subcategoryLabel =
    (item.subcategory_id ? categoryMap.get(item.subcategory_id)?.name_translations[locale] : null) ||
    (item.subcategory_id ? categoryMap.get(item.subcategory_id)?.name_translations.en : null) ||
    "-";
  const taxProfile = taxProfileMap.get(item.tax_profile_id);
  const sections = [
    { id: "general", label: t("tabs.general") },
    { id: "pricing", label: t("tabs.pricing") },
    { id: "inventory", label: t("tabs.inventory") },
    { id: "media", label: t("tabs.media") },
    { id: "translations", label: t("tabs.translations") },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={item.name_translations[locale] || item.name_translations.en}
        description={item.description_translations?.[locale] || item.description_translations?.en || t("descriptionFallback")}
        action={
          <Link href={buildLocalePath(locale, `/catalog/items/${item.id}/edit`) as Route} className={buttonVariants()}>
            {t("edit")}
          </Link>
        }
      />
      <nav className="flex flex-wrap gap-2 rounded-[24px] border border-white/70 bg-white/88 p-3">
        {sections.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
          >
            {section.label}
          </a>
        ))}
      </nav>
      <div className="grid gap-6">
        <Card id="general" className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("tabs.general")}</CardTitle>
            <CardDescription>{t("generalDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.sku")}</div><div className="font-medium">{item.sku}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.barcode")}</div><div className="font-medium">{item.barcode || "-"}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.itemType")}</div><div className="font-medium">{t(`itemTypes.${item.item_type}`)}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.category")}</div><div className="font-medium">{categoryLabel}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.subcategory")}</div><div className="font-medium">{subcategoryLabel}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.unitOfMeasure")}</div><div className="font-medium">{item.unit_of_measure}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.taxProfile")}</div><div className="font-medium">{taxProfile ? `${taxProfile.name} (${taxProfile.rate_percent}%)` : "-"}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.active")}</div><div className="font-medium">{item.is_active ? t("states.active") : t("states.inactive")}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.updatedAt")}</div><div className="font-medium">{formatDate(item.updated_at, locale)}</div></div>
          </CardContent>
        </Card>
        <Card id="pricing" className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("tabs.pricing")}</CardTitle>
            <CardDescription>{t("pricingDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.basePrice")}</div><div className="font-medium">{formatCurrency(item.base_price, locale, "CHF")}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.costPrice")}</div><div className="font-medium">{item.cost_price ? formatCurrency(item.cost_price, locale, "CHF") : "-"}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.taxProfile")}</div><div className="font-medium">{taxProfile ? `${taxProfile.name} (${taxProfile.rate_percent}%)` : "-"}</div></div>
          </CardContent>
        </Card>
        <Card id="inventory" className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("tabs.inventory")}</CardTitle>
            <CardDescription>{t("inventoryDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.trackInventory")}</div><div className="font-medium">{item.track_inventory ? t("inventory.tracked") : t("inventory.untracked")}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.allowNegativeStock")}</div><div className="font-medium">{item.allow_negative_stock ? t("yes") : t("no")}</div></div>
            <div><div className="text-sm text-[var(--muted-foreground)]">{t("fields.reorderLevel")}</div><div className="font-medium">{item.reorder_level ?? "-"}</div></div>
          </CardContent>
        </Card>
        <Card id="media" className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("tabs.media")}</CardTitle>
            <CardDescription>{t("mediaDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            {imageUrl ? (
              <div className="relative h-72 overflow-hidden rounded-2xl border bg-[var(--muted)]">
                <Image src={imageUrl} alt={item.name_translations.en || item.sku} fill className="object-cover" unoptimized />
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed bg-[var(--muted)] p-8 text-sm text-[var(--muted-foreground)]">
                {t("noImage")}
              </div>
            )}
          </CardContent>
        </Card>
        <Card id="translations" className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("tabs.translations")}</CardTitle>
            <CardDescription>{t("translationsDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 lg:grid-cols-3">
            {(["en", "de", "fr"] as const).map((translationLocale) => (
              <div key={translationLocale} className="rounded-2xl border bg-[var(--muted)] p-4">
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted-foreground)]">{t(`locales.${translationLocale}`)}</div>
                <div className="mt-3 text-sm text-[var(--muted-foreground)]">{t("fields.name")}</div>
                <div className="font-medium">{item.name_translations[translationLocale] || "-"}</div>
                <div className="mt-3 text-sm text-[var(--muted-foreground)]">{t("fields.description")}</div>
                <div className="whitespace-pre-wrap text-sm">{item.description_translations?.[translationLocale] || "-"}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
