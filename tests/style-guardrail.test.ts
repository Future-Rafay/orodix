import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Keeps the design system in charge: colors, radii come from app/globals.css tokens.
 * Existing violations are frozen in the baseline and may only go down (ui-revamp-plan).
 * After cleaning a file, refresh with: UPDATE_STYLE_BASELINE=1 npx vitest run tests/style-guardrail.test.ts
 */
const roots = ["app", "features", "components"];
const baselinePath = join(__dirname, "style-guardrail.baseline.json");

const rules = {
  hexColor: /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![-\w])/g,
  rawPalette:
    /\b(?:bg|text|border|ring|outline|fill|stroke|from|via|to|divide|placeholder|accent|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g,
  arbitraryRadius: /\brounded(?:-[a-z]{1,2})?-\[[^\]]+\]/g,
} as const;

type Counts = Record<string, Partial<Record<keyof typeof rules, number>>>;

function listTsx(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listTsx(path);
    return entry.name.endsWith(".tsx") ? [path] : [];
  });
}

function countViolations(source: string) {
  const counts: Partial<Record<keyof typeof rules, number>> = {};
  for (const [name, pattern] of Object.entries(rules) as [keyof typeof rules, RegExp][]) {
    const found = source.match(pattern)?.length ?? 0;
    if (found) counts[name] = found;
  }
  return counts;
}

function scan(): Counts {
  const root = join(__dirname, "..");
  const result: Counts = {};
  for (const dir of roots) {
    for (const file of listTsx(join(root, dir))) {
      const counts = countViolations(readFileSync(file, "utf8"));
      if (Object.keys(counts).length) result[relative(root, file).split(sep).join("/")] = counts;
    }
  }
  return result;
}

describe("style guardrail", () => {
  it("detects each kind of violation", () => {
    expect(countViolations('className="bg-[#0f172a] text-red-700 rounded-[22px]"')).toEqual({
      hexColor: 1,
      rawPalette: 1,
      arbitraryRadius: 1,
    });
    expect(countViolations('className="bg-primary text-danger rounded-lg"')).toEqual({});
  });

  it("never adds hardcoded colors or radii beyond the frozen baseline", () => {
    const current = scan();
    if (process.env.UPDATE_STYLE_BASELINE === "1") {
      writeFileSync(baselinePath, `${JSON.stringify(current, null, 2)}\n`);
      return;
    }
    const baseline: Counts = JSON.parse(readFileSync(baselinePath, "utf8"));
    const grown: string[] = [];
    for (const [file, counts] of Object.entries(current)) {
      for (const [rule, count] of Object.entries(counts)) {
        const allowed = baseline[file]?.[rule as keyof typeof rules] ?? 0;
        if (count > allowed) grown.push(`${file}: ${rule} ${count} (allowed ${allowed})`);
      }
    }
    expect(grown, "Use design tokens from app/globals.css instead").toEqual([]);
  });
});
