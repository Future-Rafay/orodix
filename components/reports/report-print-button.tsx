"use client";

import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

export function ReportPrintButton() {
  const t = useTranslations("Reports.business");
  return (
    <Button type="button" variant="outline" size="sm" className="no-print" onClick={() => window.print()}>
      <Printer />
      {t("print")}
    </Button>
  );
}
