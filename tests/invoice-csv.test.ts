import { describe, expect, it } from "vitest";

import { buildInvoiceCsv } from "@/features/invoices/server/output";

describe("buildInvoiceCsv", () => {
  it("neutralizes text that Excel would run as a formula, but keeps numbers and normal text", () => {
    const csv = buildInvoiceCsv({
      columns: [
        { key: "customer", label: "Customer" },
        { key: "total", label: "Total" },
      ],
      rows: [
        { customer: '=HYPERLINK("http://evil","x")', total: -12.5 },
        { customer: "@SUM(A1)", total: "-3.20" },
        { customer: 'Müller "AG"', total: 10 },
      ],
    });

    expect(csv.split("\n")).toEqual([
      "Customer,Total",
      '"\'=HYPERLINK(""http://evil"",""x"")","-12.5"',
      '"\'@SUM(A1)","-3.20"',
      '"Müller ""AG""","10"',
    ]);
  });
});
