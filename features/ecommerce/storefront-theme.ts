import type { CSSProperties } from "react";

const HEX_COLOR = /^#([0-9a-f]{6})$/i;

/** Theme a new storefront starts with; also the color-picker fallback. */
export const STOREFRONT_THEME_DEFAULTS = {
  primaryColor: "#14532d",
  secondaryColor: "#f4a261",
  surfaceStyle: "soft",
  typography: "Aptos",
} as const;

/** WCAG relative luminance of a #rrggbb color. */
function luminance(hex: string) {
  const channels = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/**
 * CSS variables that let a storefront's brand color replace the `primary` token.
 * Only a strict #rrggbb value is accepted: anything else keeps the default teal.
 */
export function getStorefrontThemeStyle(themeConfig: Record<string, unknown> | null | undefined): CSSProperties | undefined {
  const primary = typeof themeConfig?.primaryColor === "string" ? themeConfig.primaryColor.trim() : "";
  if (!HEX_COLOR.test(primary)) return undefined;

  // White text needs a dark enough brand color (contrast >= 4.5 against white means luminance <= ~0.18).
  const foreground = luminance(primary) <= 0.18 ? "#ffffff" : "#111111";

  return {
    "--primary": primary,
    "--primary-hover": `color-mix(in oklch, ${primary} 88%, black)`,
    "--primary-foreground": foreground,
    "--ring": primary,
    "--accent": `color-mix(in oklch, ${primary} 10%, white)`,
    "--accent-foreground": `color-mix(in oklch, ${primary} 85%, black)`,
  } as CSSProperties;
}
