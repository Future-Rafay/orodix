import { mkdirSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { navigationGroups } from "../../lib/navigation";
import { routeCheckDefinitions } from "../../lib/routes";

/**
 * Screenshots every static route at phone, tablet and desktop width (ui-revamp-plan Phase 0).
 * Needs `npm run dev` and a TEST account (production DB):
 *   $env:ORODIX_E2E_EMAIL="..."; $env:ORODIX_E2E_PASSWORD="..."; $env:SHOT_SET="before"; npx playwright test ui-screenshots
 * Output: docs/screenshots/<SHOT_SET>/<width>/<route>.png (git-ignored).
 */
const widths = [375, 768, 1280];
const set = process.env.SHOT_SET ?? "current";
const locale = process.env.SHOT_LOCALE ?? "en";

const paths = [
  ...new Set([
    ...routeCheckDefinitions.filter((route) => route.exists).map((route) => route.path),
    ...navigationGroups.flatMap((group) => group.items.map((item) => item.href)),
  ]),
].filter((path) => !path.includes("[") && !path.startsWith("/pos/register"));

test("ui screenshots", async ({ page }) => {
  const email = process.env.ORODIX_E2E_EMAIL;
  const password = process.env.ORODIX_E2E_PASSWORD;
  test.skip(!email || !password, "Set ORODIX_E2E_EMAIL and ORODIX_E2E_PASSWORD (test account only)");

  await page.goto(`/${locale}/login`);
  await page.locator("#email").fill(email!);
  await page.locator("#password").fill(password!);
  await page.locator('button[type="submit"]').click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 30_000 });

  for (const width of widths) {
    const dir = `docs/screenshots/${set}/${width}`;
    mkdirSync(dir, { recursive: true });
    await page.setViewportSize({ width, height: width < 768 ? 812 : 900 });
    for (const path of paths) {
      await page.goto(`/${locale}${path === "/" ? "" : path}`, { waitUntil: "networkidle" });
      const name = path === "/" ? "home" : path.slice(1).replaceAll("/", "__");
      await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
    }
  }
});
