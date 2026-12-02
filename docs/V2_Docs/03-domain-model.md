# 03 — Domain Model

## Sales Document Strategy
Use a generic `sales_documents` table with `document_type` and `sales_channel`.
This preserves reuse across invoice, POS receipt, and eCommerce order.

## Channel Attribution
Every commercial transaction must preserve:
- sales_channel
- branch_id
- source_salesperson_id nullable
- source_pos_terminal_id nullable
- source_storefront_id nullable

## Inventory Strategy
Use `inventory_movements` as the source of truth.
Optional `stock_on_hand` view or cache may exist, but never as the only truth.

## Translation Strategy
Use translation tables for:
- categories
- subcategories
- items
- template labels where applicable

## Snapshot Strategy
On invoice issuance, snapshot:
- customer display and billing details
- line description, unit, pricing, discounts, tax rate
- selected locale
- template version/config
- company header fields relevant to the PDF/email output
