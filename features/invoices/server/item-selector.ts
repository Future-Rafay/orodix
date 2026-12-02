import type { ItemRecord } from "@/features/catalog/types";

export function filterInvoiceSelectableItems(items: ItemRecord[]) {
  return items.filter((item) => item.is_active && item.allow_sales_invoice !== false);
}
