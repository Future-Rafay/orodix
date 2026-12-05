import { describe, expect, it } from "vitest";

import { getStorefrontThemeStyle } from "@/features/ecommerce/storefront-theme";

describe("getStorefrontThemeStyle", () => {
  it("maps a dark brand color to primary with white text", () => {
    const style = getStorefrontThemeStyle({ primaryColor: "#14532d" }) as Record<string, string>;
    expect(style["--primary"]).toBe("#14532d");
    expect(style["--primary-foreground"]).toBe("#ffffff");
  });

  it("uses dark text on a light brand color", () => {
    const style = getStorefrontThemeStyle({ primaryColor: "#f4a261" }) as Record<string, string>;
    expect(style["--primary-foreground"]).toBe("#111111");
  });

  it("ignores anything that is not a strict #rrggbb color", () => {
    expect(getStorefrontThemeStyle({ primaryColor: "red; background: url(x)" })).toBeUndefined();
    expect(getStorefrontThemeStyle({ primaryColor: "#fff" })).toBeUndefined();
    expect(getStorefrontThemeStyle({})).toBeUndefined();
    expect(getStorefrontThemeStyle(null)).toBeUndefined();
  });
});
