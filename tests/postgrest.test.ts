import { describe, expect, it } from "vitest";

import { ilikeValue } from "@/lib/postgrest";

describe("ilikeValue", () => {
  it("quotes the term so commas, brackets and quotes cannot break an .or() filter", () => {
    expect(ilikeValue("Müller, AG (Zürich)")).toBe('"%Müller, AG (Zürich)%"');
    expect(ilikeValue('say "hi" \\ bye')).toBe('"%say \\"hi\\" \\\\ bye%"');
  });
});
