import { describe, expect, it } from "vitest";

import { findActiveNavItem, navigationGroups } from "@/lib/navigation";

describe("findActiveNavItem", () => {
  it("matches a page and its sub-pages to one nav entry", () => {
    expect(findActiveNavItem("/sales/invoices")?.item.key).toBe("invoices");
    expect(findActiveNavItem("/sales/invoices/abc-123/edit")?.item.key).toBe("invoices");
  });

  it("prefers the longest href so nested entries never double-highlight", () => {
    const hrefs = navigationGroups.flatMap((group) => group.items.map((item) => item.href as string));
    const nested = hrefs.find((href) => hrefs.some((other) => other !== href && href.startsWith(`${other}/`)));
    if (nested) expect(findActiveNavItem(nested)?.item.href).toBe(nested);
  });

  it("does not match on a shared prefix that is not a path segment", () => {
    expect(findActiveNavItem("/dashboardx")).toBeNull();
    expect(findActiveNavItem("/unknown")).toBeNull();
  });

  it("gives every nav item a unique href", () => {
    const hrefs = navigationGroups.flatMap((group) => group.items.map((item) => item.href));
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});
