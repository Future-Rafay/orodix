import { describe, expect, it } from "vitest";

import { navigationGroups } from "@/lib/navigation";
import { appRoutes, routeCheckDefinitions, withLocale } from "@/lib/routes";

describe("route stability", () => {
  it("generates locale-aware canonical routes without duplicating locale segments", () => {
    expect(withLocale("en", "/dashboard")).toBe("/en/dashboard");
    expect(withLocale("en", "/en/dashboard")).toBe("/en/dashboard");
    expect(appRoutes.posLayouts("de")).toBe("/de/pos/layouts");
    expect(appRoutes.invoices("fr")).toBe("/fr/sales/invoices");
  });

  it("keeps sidebar links as canonical unlocalized app paths", () => {
    const links = navigationGroups.flatMap((group) => group.items.map((item) => item.href));
    const deprecatedPosLayoutRoute = ["/settings", "pos", "layouts"].join("/");

    expect(links).toContain("/pos/layouts");
    expect(links).not.toContain(deprecatedPosLayoutRoute);
    expect(links.every((href) => href.startsWith("/"))).toBe(true);
    expect(links.every((href) => !href.match(/^\/(en|de|fr)(\/|$)/))).toBe(true);
  });

  it("tracks missing compatibility routes explicitly", () => {
    expect(routeCheckDefinitions.find((route) => route.path === "/reports/monthly-invoices")).toMatchObject({
      exists: false,
    });
  });
});
