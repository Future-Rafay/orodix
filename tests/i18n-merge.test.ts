import { describe, expect, it } from "vitest";

import { mergeMessages } from "@/i18n/request";

describe("mergeMessages", () => {
  it("keeps nested keys from earlier files while later files still win on the same key", () => {
    const merged = mergeMessages(
      { Navigation: { operations: { overview: "Overview" }, groups: { sales: "Sales" } } },
      { Navigation: { groups: { sales: "Verkauf" } } },
    );
    expect(merged).toEqual({ Navigation: { operations: { overview: "Overview" }, groups: { sales: "Verkauf" } } });
  });
});
