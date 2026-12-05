"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import type { Route } from "next";
import Link from "next/link";
import { CheckCircle2, Eye, LayoutDashboard, Store, Utensils } from "lucide-react";

import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  BUSINESS_TEMPLATES,
} from "@/features/business-templates/business-template-registry";
import type { BusinessTemplateKey } from "@/features/business-templates/types";
import {
  applyPosBusinessTemplate,
  type PosTemplateApplySummary,
} from "@/features/pos/templates/actions";
import type { BranchSummary } from "@/features/tenant/types";
import type { Locale } from "@/lib/i18n";
import { appRoutes } from "@/lib/routes";

type TemplateSelectionProps = {
  tenantId: string;
  branch: BranchSummary | null;
  locale: Locale;
};

const blankTemplate = {
  templateKey: "blank",
  name: { en: "Blank setup", de: "Leeres Setup", fr: "Configuration vide" },
  description: {
    en: "Start without seeded categories, layouts, groups, or tables.",
    de: "Ohne vorbereitete Kategorien, Layouts, Gruppen oder Tische starten.",
    fr: "Démarrer sans catégories, dispositions, groupes ni tables.",
  },
};

function getTemplateLabel(
  label: { en: string; de?: string; fr?: string },
  locale: Locale,
) {
  return label[locale] || label.en;
}

function getTemplateIcon(templateKey: string) {
  if (templateKey === "restaurant-cafe") return Utensils;
  if (templateKey === "grocery-supermarket") return Store;
  return LayoutDashboard;
}

function SummaryRow({
  label,
  created,
  skipped,
}: {
  label: string;
  created: number;
  skipped: number;
}) {
  const t = useTranslations("POS.templatesPage");
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-muted px-3 py-2 text-sm">
      <span>{label}</span>
      <span className="font-medium">
        {t("counts", { created, skipped })}
      </span>
    </div>
  );
}

export function TemplateSelection({
  tenantId,
  branch,
  locale,
}: TemplateSelectionProps) {
  const t = useTranslations("POS.templatesPage");
  const templates = useMemo(
    () => [...BUSINESS_TEMPLATES, blankTemplate],
    [],
  );
  const [selectedKey, setSelectedKey] =
    useState<BusinessTemplateKey | "blank">("restaurant-cafe");
  const [createCategories, setCreateCategories] = useState(true);
  const [createProductGroups, setCreateProductGroups] = useState(true);
  const [createPosLayout, setCreatePosLayout] = useState(true);
  const [createRestaurantTables, setCreateRestaurantTables] = useState(true);
  const [summary, setSummary] = useState<PosTemplateApplySummary | null>(null);
  const [isPending, startTransition] = useTransition();

  const selectedTemplate = BUSINESS_TEMPLATES.find(
    (template) => template.key === selectedKey,
  );

  function applyTemplate() {
    if (!selectedTemplate) {
      setSummary({
        status: "success",
        templateKey: "blank",
        created: {
          categories: 0,
          subcategories: 0,
          productGroups: 0,
          posLayouts: 0,
          restaurantHalls: 0,
          restaurantTables: 0,
          businessBehaviors: 0,
        },
        skipped: {
          categories: 0,
          subcategories: 0,
          productGroups: 0,
          posLayouts: 0,
          restaurantHalls: 0,
          restaurantTables: 0,
          businessBehaviors: 0,
        },
        errors: [],
      });
      return;
    }

    startTransition(async () => {
      const result = await applyPosBusinessTemplate({
        tenantId,
        branchId: branch?.id ?? null,
        templateKey: selectedTemplate.templateKey,
        locale,
        options: {
          createCategories,
          createProductGroups,
          createPosLayout,
          createRestaurantTables:
            selectedTemplate.supportsRestaurantTables &&
            createRestaurantTables,
        },
      });
      setSummary(result);
    });
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          {templates.map((template) => {
            const templateKey = template.templateKey as
              | BusinessTemplateKey
              | "blank";
            const Icon = getTemplateIcon(templateKey);
            const isSelected = selectedKey === templateKey;

            return (
              <button
                key={templateKey}
                type="button"
                onClick={() => {
                  setSelectedKey(templateKey);
                  setSummary(null);
                }}
                className={`rounded-lg border bg-card p-4 text-left transition-shadow hover:border-border-strong ${
                    isSelected
                    ? "border-primary"
                    : "border-border"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex size-10 items-center justify-center rounded-lg bg-muted">
                    <Icon className="size-5" />
                  </div>
                  {isSelected ? (
                    <CheckCircle2 className="size-5 text-primary" />
                  ) : null}
                </div>
                <div className="mt-4 font-semibold">
                  {getTemplateLabel(template.name, locale)}
                </div>
                <div className="mt-2 text-sm text-muted-foreground">
                  {getTemplateLabel(template.description, locale)}
                </div>
              </button>
            );
          })}
        </div>

        {selectedTemplate ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Eye className="size-5" />
                {t("preview")}
              </CardTitle>
              <CardDescription>
                {t("previewDescription")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <div className="mb-2 text-sm font-medium">{t("categories")}</div>
                <div className="flex flex-wrap gap-2">
                  {selectedTemplate.categories.map((category) => (
                    <span
                      key={category.code}
                      className="rounded-md px-2.5 py-1 text-xs font-medium"
                      style={{
                        backgroundColor: category.visual.backgroundColor,
                        color: category.visual.textColor,
                      }}
                    >
                      {getTemplateLabel(category.label, locale)}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 text-sm font-medium">{t("posTabs")}</div>
                <div className="flex flex-wrap gap-2">
                  {selectedTemplate.posLayout.tabs.map((tab) => (
                    <span
                      key={tab.id}
                      className="rounded-md border border-border bg-muted px-2.5 py-1 text-xs font-medium"
                    >
                      {getTemplateLabel(tab.label, locale)}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 text-sm font-medium">{t("productGroups")}</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {selectedTemplate.productGroups.map((group) => (
                    <div
                      key={group.code}
                      className="rounded-lg border border-border bg-card px-3 py-2 text-sm"
                    >
                      {group.name}
                    </div>
                  ))}
                </div>
              </div>
              {selectedTemplate.restaurantHalls?.length ? (
                <div>
                  <div className="mb-2 text-sm font-medium">
                    {t("hallsAndTables")}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {selectedTemplate.restaurantHalls.map((hall) => (
                      <div
                        key={hall.code}
                        className="rounded-lg border border-border bg-card px-3 py-2 text-sm"
                      >
                        <div className="font-medium">{hall.name}</div>
                        <div className="text-muted-foreground">
                          {t("tableCount", { count: hall.tables.length })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ) : null}
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{t("applyOptions")}</CardTitle>
            <CardDescription>
              {t("applyDescription")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex items-center gap-3 text-sm">
              <Checkbox
                checked={createCategories}
                onChange={(event) => setCreateCategories(event.target.checked)}
              />
              {t("createCategories")}
            </label>
            <label className="flex items-center gap-3 text-sm">
              <Checkbox
                checked={createProductGroups}
                onChange={(event) =>
                  setCreateProductGroups(event.target.checked)
                }
              />
              {t("createProductGroups")}
            </label>
            <label className="flex items-center gap-3 text-sm">
              <Checkbox
                checked={createPosLayout}
                onChange={(event) => setCreatePosLayout(event.target.checked)}
              />
              {t("createPosLayout")}
            </label>
            {selectedTemplate?.supportsRestaurantTables ? (
              <label className="flex items-center gap-3 text-sm">
                <Checkbox
                  checked={createRestaurantTables}
                  onChange={(event) =>
                    setCreateRestaurantTables(event.target.checked)
                  }
                />
                {t("createTables")}
              </label>
            ) : null}
            <Button
              type="button"
              onClick={applyTemplate}
              disabled={isPending}
              className="w-full"
            >
              {isPending ? t("applying") : t("apply")}
            </Button>
            <div className="text-xs text-muted-foreground">
              {t("applyingTo", { scope: branch?.name ?? t("tenantScope") })}
            </div>
          </CardContent>
        </Card>

        {summary ? (
          <Card>
            <CardHeader>
              <CardTitle>
                {summary.status === "success" ? t("applied") : t("result")}
              </CardTitle>
              <CardDescription>
                {t("resultDescription")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <SummaryRow
                label={t("categories")}
                created={summary.created.categories}
                skipped={summary.skipped.categories}
              />
              <SummaryRow
                label={t("subcategories")}
                created={summary.created.subcategories}
                skipped={summary.skipped.subcategories}
              />
              <SummaryRow
                label={t("productGroups")}
                created={summary.created.productGroups}
                skipped={summary.skipped.productGroups}
              />
              <SummaryRow
                label={t("posLayouts")}
                created={summary.created.posLayouts}
                skipped={summary.skipped.posLayouts}
              />
              <SummaryRow
                label={t("restaurantHalls")}
                created={summary.created.restaurantHalls}
                skipped={summary.skipped.restaurantHalls}
              />
              <SummaryRow
                label={t("restaurantTables")}
                created={summary.created.restaurantTables}
                skipped={summary.skipped.restaurantTables}
              />
              <SummaryRow
                label={t("businessBehaviors")}
                created={summary.created.businessBehaviors}
                skipped={summary.skipped.businessBehaviors}
              />
              <Link
                href={appRoutes.businessBehaviors(locale) as Route}
                className={buttonVariants({
                  variant: "outline",
                  className: "w-full",
                })}
              >
                {t("reviewBehaviors")}
              </Link>
              {summary.errors.length ? (
                <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
                  {summary.errors.join(" ")}
                </div>
              ) : null}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
