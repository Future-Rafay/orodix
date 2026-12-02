# POS Professional Pack Implementation Note

This implementation lands the POS phase-1 module on top of the existing invoice-backed commerce schema instead of introducing a new generic `sales_documents` table.

## Rule Mapping

- Shared commerce core:
  POS completion writes to `public.invoices` with `sales_channel = 'pos'`, stores the receipt snapshot on `snapshot_data`, and stores terminal/session-specific data in `public.pos_sale_metadata`.
- Transactional completion:
  `public.complete_pos_sale` in `sql/011_pos_professional_pack.sql` performs document numbering, invoice creation, line creation, payment insertion, allocation insertion, cash movement posting, inventory movement posting, POS metadata creation, and activity logging in one database transaction.
- Terminal/session enforcement:
  `public.open_pos_register_session`, `public.close_pos_register_session`, and `public.complete_pos_sale` validate terminal state and session requirements.
- Server-side totals:
  `features/pos/actions/pos-actions.ts` re-resolves prices and discounts using the shared pricing utility before calling the SQL completion function. Browser totals remain provisional.
- Pricing and discount permissions:
  `features/pos/server/engine.ts` enforces role-based checks for price overrides, manual discounts, layout management, drawer access, and selling permissions.
- Receipt snapshot:
  `public.complete_pos_sale` builds the immutable receipt snapshot in `snapshot_data` and `pos_sale_metadata.payload`. Reprint reads from stored data and increments `receipt_reprint_count` through `public.reprint_pos_receipt`.
- Cash handling:
  Cash sales write `pos_cash_movements` rows in the completion transaction. Session close computes expected cash from ledgered cash movements.
- Inventory posting:
  Stock-tracked POS lines create `inventory_movements` with `movement_type = 'pos_sale'`. This implementation also adds `source_document_line_id` to support line-level attribution.
- Drawer audit:
  `public.log_pos_cash_drawer_open` writes an `activity_log` event for manual drawer access.
- Layout designer:
  `features/pos/components/pos-layout-designer.tsx` saves a schema-only layout. `features/pos/server/engine.ts` validates screen references before persistence through zod and runtime helpers.
- Locale behavior:
  POS UI and receipt snapshot support `en`, `de`, and `fr`. The completion action persists the selected locale into the receipt snapshot and the document locale fields.

## Known TODOs

- This repo still lacks the generic `sales_documents` abstraction assumed by the blueprint. POS currently maps onto `public.invoices` as the least disruptive phase-1 path.
- Session close currently computes cash variance from movement rows but does not yet support manager approval thresholds.
- Hardware actions remain browser-first. Printer and drawer integrations are logged and configured, but direct bridge-based hardware control is a later phase.
- Returns, refunds, split payments beyond the current payload shape, and offline queueing remain follow-up work.
