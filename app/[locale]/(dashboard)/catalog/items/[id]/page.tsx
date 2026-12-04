import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { ImageOff } from "lucide-react";

import { PageShell } from "@/components/layout/page-shell";
import { StatusBadge } from "@/components/layout/status-badge";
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
  const listT = await getTranslations("Catalog.items");
  const taxLabel = taxProfile ? `${taxProfile.name} (${taxProfile.rate_percent}%)` : "-";

  return (
    <PageShell
      back={{ href: buildLocalePath(locale, "/catalog/items"), label: listT("title") }}
      title={item.name_translations[locale] || item.name_translations.en}
      meta={<StatusBadge status={item.is_active ? "active" : "warning"} label={item.is_active ? t("states.active") : t("states.inactive")} />}
      description={item.description_translations?.[locale] || item.description_translations?.en || t("descriptionFallback")}
      primaryAction={
        <Link href={buildLocalePath(locale, `/catalog/items/${item.id}/edit`) as Route} className={buttonVariants()}>
          {t("edit")}
        </Link>
      }
      aside={
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">{t("tabs.media")}</CardTitle>
            <CardDescription>{t("mediaDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            {imageUrl ? (
              <div className="relative aspect-square overflow-hidden rounded-md border border-border bg-muted">
                <Image src={imageUrl} alt={item.name_translations.en || item.sku} fill className="object-cover" unoptimized />
              </div>
            ) : (
              <div className="flex aspect-square flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border bg-muted text-sm text-muted-foreground">
                <ImageOff className="size-5" />
                {t("noImage")}
              </div>
            )}
          </CardContent>
        </Card>
      }
    >
      <Card>
        <CardHeader>
          <CardTitle>{t("tabs.general")}</CardTitle>
          <CardDescription>{t("generalDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Field label={t("fields.sku")} value={item.sku} />
            <Field label={t("fields.barcode")} value={item.barcode || "-"} />
            <Field label={t("fields.itemType")} value={t(`itemTypes.${item.item_type}`)} />
            <Field label={t("fields.category")} value={categoryLabel} />
            <Field label={t("fields.subcategory")} value={subcategoryLabel} />
            <Field label={t("fields.unitOfMeasure")} value={item.unit_of_measure} />
            <Field label={t("fields.updatedAt")} value={formatDate(item.updated_at, locale)} />
          </dl>
        </CardContent>
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("tabs.pricing")}</CardTitle>
            <CardDescription>{t("pricingDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Field label={t("fields.basePrice")} value={formatCurrency(item.base_price, locale, "CHF")} numeric />
              <Field label={t("fields.costPrice")} value={item.cost_price ? formatCurrency(item.cost_price, locale, "CHF") : "-"} numeric />
              <Field label={t("fields.taxProfile")} value={taxLabel} />
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("tabs.inventory")}</CardTitle>
            <CardDescription>{t("inventoryDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Field label={t("fields.trackInventory")} value={item.track_inventory ? t("inventory.tracked") : t("inventory.untracked")} />
              <Field label={t("fields.allowNegativeStock")} value={item.allow_negative_stock ? t("yes") : t("no")} />
              <Field label={t("fields.reorderLevel")} value={item.reorder_level ?? "-"} numeric />
            </dl>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{t("tabs.translations")}</CardTitle>
          <CardDescription>{t("translationsDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-3">
          {(["en", "de", "fr"] as const).map((translationLocale) => (
            <div key={translationLocale} className="space-y-3 rounded-md bg-muted/60 p-4">
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t(`locales.${translationLocale}`)}</div>
              <Field label={t("fields.name")} value={item.name_translations[translationLocale] || "-"} />
              <div>
                <div className="text-sm text-muted-foreground">{t("fields.description")}</div>
                <div className="whitespace-pre-wrap text-sm">{item.description_translations?.[translationLocale] || "-"}</div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </PageShell>
  );
}

function Field({ label, value, numeric }: { label: string; value: ReactNode; numeric?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={numeric ? "font-medium tabular-nums" : "font-medium break-words"}>{value}</dd>
    </div>
  );
}
