import type { MetadataRoute } from "next";

import { helpArticles } from "@/features/help/content";
import { locales } from "@/lib/i18n";

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://orodix.local";

export default function sitemap(): MetadataRoute.Sitemap {
  const publicPaths = ["", "/features", "/pricing", "/help"];
  const staticEntries = locales.flatMap((locale) =>
    publicPaths.map((path) => ({
      url: `${baseUrl}/${locale}${path}`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : 0.8,
    })),
  );

  const helpEntries = locales.flatMap((locale) =>
    helpArticles.map((article) => ({
      url: `${baseUrl}/${locale}/help/${article.slug}`,
      lastModified: new Date(),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  );

  return [...staticEntries, ...helpEntries];
}
