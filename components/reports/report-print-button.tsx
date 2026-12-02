"use client";

import { Button } from "@/components/ui/button";

export function ReportPrintButton() {
  return (
    <Button type="button" variant="outline" size="sm" className="no-print" onClick={() => window.print()}>
      Print
    </Button>
  );
}
