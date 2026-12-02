import { describe, expect, it } from "vitest";

import { todayIn } from "@/lib/dates";

describe("todayIn", () => {
  it("uses the Swiss date, not the UTC date, just after midnight", () => {
    // 00:30 on 1 January in Zurich is still 31 December in UTC.
    expect(todayIn("Europe/Zurich", new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
    // Summer time (UTC+2).
    expect(todayIn("Europe/Zurich", new Date("2026-07-14T22:15:00Z"))).toBe("2026-07-15");
    expect(todayIn("Europe/Zurich", new Date("2026-07-14T12:00:00Z"))).toBe("2026-07-14");
  });
});
