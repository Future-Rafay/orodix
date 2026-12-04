import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Orodix POS",
    short_name: "Orodix POS",
    description:
      "Browser-based POS for desktop, tablet, and touchscreen registers.",
    start_url: "/en/pos",
    scope: "/",
    display: "standalone",
    background_color: "#f9fafb",
    theme_color: "#007475",
    icons: [
      {
        src: "/orodix-mark.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
