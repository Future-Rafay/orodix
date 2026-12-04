-- Review 2026-12-05 of 044, two follow-ups in create_ecommerce_order's stock check:
-- 1. The check relied on the lock on the storefront row, so two storefronts of the same business could
--    both sell the last unit. It now locks the ordered items' rows (in id order, so two orders never
--    wait on each other in a loop) before checking.
-- 2. It called get_available_to_sell, which totals the stock of every item in the business while other
--    orders wait. It now totals only the ordered items, with the same formula: stock movements minus
--    active reservations, on the storefront's default branch (all branches when none is set).
-- The till (complete_pos_sale) does not check stock by design: it sells what is physically there.
-- Edits the live body in place (044 text must be present); same signature keeps the grants.

do $$
declare
  definition text;
  rewritten text;
  old_check text := E'    where requested.quantity > coalesce((\n'
    || E'      select sum(stock.quantity_available_to_sell)\n'
    || E'      from public.get_available_to_sell(p_tenant_id, nullif(v_storefront.checkout_config->>''default_branch_id'', '''')::uuid) as stock\n'
    || E'      where stock.item_id = requested.item_id\n'
    || E'    ), 0)\n';
  new_check text := E'    where requested.quantity > coalesce((\n'
    || E'      select sum(movement.quantity_delta)\n'
    || E'      from public.inventory_movements movement\n'
    || E'      where movement.tenant_id = p_tenant_id\n'
    || E'        and movement.item_id = requested.item_id\n'
    || E'        and (nullif(v_storefront.checkout_config->>''default_branch_id'', '''') is null\n'
    || E'          or movement.branch_id = nullif(v_storefront.checkout_config->>''default_branch_id'', '''')::uuid)\n'
    || E'    ), 0) - coalesce((\n'
    || E'      select sum(reservation.reserved_quantity - reservation.fulfilled_quantity - reservation.released_quantity)\n'
    || E'      from public.inventory_reservations reservation\n'
    || E'      where reservation.tenant_id = p_tenant_id\n'
    || E'        and reservation.item_id = requested.item_id\n'
    || E'        and reservation.status in (''active'', ''partially_fulfilled'')\n'
    || E'        and (nullif(v_storefront.checkout_config->>''default_branch_id'', '''') is null\n'
    || E'          or reservation.branch_id = nullif(v_storefront.checkout_config->>''default_branch_id'', '''')::uuid)\n'
    || E'    ), 0)\n';
  item_lock text := E'  -- Lock the ordered items so orders from any storefront of this business wait their turn.\n'
    || E'  perform 1\n'
    || E'  from public.catalog_items item\n'
    || E'  where item.tenant_id = p_tenant_id\n'
    || E'    and item.id in (select (line->>''item_id'')::uuid from jsonb_array_elements(p_lines) as line)\n'
    || E'  order by item.id\n'
    || E'  for update;\n\n';
  check_start text := E'  if exists (\n    select 1\n    from (\n      select (line->>''item_id'')::uuid as item_id, sum((line->>''quantity'')::numeric) as quantity\n';
begin
  select pg_get_functiondef('public.create_ecommerce_order(uuid,uuid,uuid,uuid,text,jsonb,jsonb,jsonb,jsonb)'::regprocedure)
  into definition;

  if position('Lock the ordered items' in definition) > 0 then
    return; -- already applied
  end if;
  if position(old_check in definition) = 0 or position(check_start in definition) = 0 then
    raise exception 'Stock check from 044 not found in create_ecommerce_order';
  end if;

  rewritten := replace(replace(definition, old_check, new_check), check_start, item_lock || check_start);
  execute rewritten;
end
$$;
