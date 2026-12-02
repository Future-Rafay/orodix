import type { PosDashboardTileLabel } from "@/features/pos/types";

export type TemplateCategoryMatchRow = {
  code: string;
  name_translations: Record<string, string | undefined>;
};

export type TemplateCategoryMatchInput = {
  code: string;
  label: PosDashboardTileLabel;
};

export function normalizeTemplateName(value: string | null | undefined) {
  return (value ?? "").trim().toLocaleLowerCase();
}

export function templateCategoryMatchesExisting(
  row: TemplateCategoryMatchRow,
  templateCategory: TemplateCategoryMatchInput,
) {
  if (row.code === templateCategory.code) return true;

  const rowNames = [
    row.name_translations.en,
    row.name_translations.de,
    row.name_translations.fr,
  ].map(normalizeTemplateName);
  const templateNames = [
    templateCategory.label.en,
    templateCategory.label.de,
    templateCategory.label.fr,
  ].map(normalizeTemplateName);

  return templateNames.some((name) => name && rowNames.includes(name));
}
