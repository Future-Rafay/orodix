import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    storage: {
      from: () => ({
        createSignedUrls: async (paths: string[]) => ({ data: paths.map((path) => ({ path, signedUrl: `signed:${path}` })), error: null }),
      }),
    },
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));

import { getStorefrontImageUrl, getStorefrontImageUrls } from "@/features/ecommerce/server/repository";

describe("getStorefrontImageUrl", () => {
  it("signs a path inside the storefront's tenant folder", async () => {
    expect(await getStorefrontImageUrl("tenant-a/items/x.jpg", "tenant-a")).toBe("signed:tenant-a/items/x.jpg");
  });

  it("refuses paths from another tenant or with traversal", async () => {
    expect(await getStorefrontImageUrl("tenant-b/items/x.jpg", "tenant-a")).toBeNull();
    expect(await getStorefrontImageUrl("tenant-a/../tenant-b/x.jpg", "tenant-a")).toBeNull();
  });

  it("passes through full URLs and returns null for empty paths", async () => {
    expect(await getStorefrontImageUrl("https://cdn.example.com/x.jpg", "tenant-a")).toBe("https://cdn.example.com/x.jpg");
    expect(await getStorefrontImageUrl(null, "tenant-a")).toBeNull();
  });

  it("signs a batch and leaves out refused paths", async () => {
    const urls = await getStorefrontImageUrls(["tenant-a/a.jpg", "tenant-b/b.jpg", null, "tenant-a/a.jpg"], "tenant-a");
    expect([...urls.entries()]).toEqual([["tenant-a/a.jpg", "signed:tenant-a/a.jpg"]]);
  });
});
