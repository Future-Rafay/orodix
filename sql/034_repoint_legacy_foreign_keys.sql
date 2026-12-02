-- Production still has foreign keys to the legacy items / sales_documents / payments tables, which nothing writes to
-- (all three were empty on 2026-12-02). Every insert of a catalog item, invoice or invoice payment id therefore failed
-- (stock posting, POS sales, publishing products, carts, price lists). Re-point them to the tables the app uses.
-- Constraints are added VALIDATED: if a legacy row ever existed, this fails and changes nothing.

do $$
declare
  fk text[];
begin
  foreach fk slice 1 in array array[
    -- table, column, new target table, on delete
    ['inventory_movements', 'item_id', 'catalog_items', 'restrict'],
    ['storefront_item_publications', 'item_id', 'catalog_items', 'cascade'],
    ['cart_lines', 'item_id', 'catalog_items', 'cascade'],
    ['product_group_items', 'item_id', 'catalog_items', 'cascade'],
    ['customer_item_prices', 'item_id', 'catalog_items', 'cascade'],
    ['customer_group_item_prices', 'item_id', 'catalog_items', 'cascade'],
    ['payment_allocations', 'payment_id', 'invoice_payments', 'cascade'],
    ['ecommerce_order_metadata', 'sales_document_id', 'invoices', 'cascade'],
    ['ecommerce_payment_attempts', 'sales_document_id', 'invoices', 'set null']
  ]
  loop
    execute format('alter table public.%I drop constraint if exists %I', fk[1], fk[1] || '_' || fk[2] || '_fkey');
    execute format(
      'alter table public.%I add constraint %I foreign key (%I) references public.%I (id) on delete %s',
      fk[1], fk[1] || '_' || fk[2] || '_fkey', fk[2], fk[3], fk[4]
    );
  end loop;
end
$$;

-- Movements point at invoices, returns or transfers depending on source_document_type, so these stay unconstrained.
alter table public.inventory_movements drop constraint if exists inventory_movements_source_document_id_fkey;
alter table public.inventory_movements drop constraint if exists inventory_movements_source_document_line_id_fkey;

-- Refunds are recorded as negative allocations; the legacy check only allowed positive amounts.
alter table public.payment_allocations drop constraint if exists payment_allocations_allocated_amount_check;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'payment_allocations_amount_nonzero') then
    alter table public.payment_allocations add constraint payment_allocations_amount_nonzero check (allocated_amount <> 0);
  end if;
end
$$;
