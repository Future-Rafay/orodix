import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

// "Fast moving" counts come from one database total per item, not from downloading sale lines (1,000-row cap).
describe("POS sales totals", () => {
  it("the till and the smart group read pos_item_sales_totals instead of raw sale lines", () => {
    for (const file of ["features/pos/server/repository.ts", "features/pos/actions/pos-actions.ts"]) {
      const source = readFileSync(file, "utf8");
      expect(source).toContain('rpc("pos_item_sales_totals"');
      expect(source).not.toContain('.eq("invoice.sales_channel", "pos")');
    }
  });

  it("the function sums POS lines per item and runs with the caller's row-level security", () => {
    const sql = readFileSync("sql/046_pos_item_sales_totals.sql", "utf8");
    expect(sql).toContain("security invoker");
    expect(sql).toContain("invoice.sales_channel = 'pos'");
    expect(sql).toContain("group by line.item_id");
  });
});
