import { describe, expect, it } from "vitest";

import { chunk, fetchAllRows, ilikeValue } from "@/lib/postgrest";

describe("fetchAllRows", () => {
  it("reads past the 1,000-row limit and stops at the first short page", async () => {
    const table = Array.from({ length: 2345 }, (_, index) => index);
    const ranges: Array<[number, number]> = [];
    const rows = await fetchAllRows(async (from, to) => {
      ranges.push([from, to]);
      return { data: table.slice(from, to + 1), error: null };
    });
    expect(rows).toHaveLength(2345);
    expect(ranges).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });

  it("throws the query error instead of returning partial data", async () => {
    await expect(fetchAllRows(async () => ({ data: null, error: new Error("boom") }))).rejects.toThrow("boom");
  });

  it("splits id lists into batches", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});

describe("ilikeValue", () => {
  it("quotes the term so commas, brackets and quotes cannot break an .or() filter", () => {
    expect(ilikeValue("Müller, AG (Zürich)")).toBe('"%Müller, AG (Zürich)%"');
    expect(ilikeValue('say "hi" \\ bye')).toBe('"%say \\"hi\\" \\\\ bye%"');
  });
});
