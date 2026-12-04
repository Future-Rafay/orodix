-- Audit 2026-12-04, finding 6.
-- The online store checked stock in the app before calling create_ecommerce_order, outside the
-- function's lock on the storefront row, so two shoppers buying the last unit at the same moment
-- could both pass. The check now also runs inside the function, right after that lock, summed per
-- item (the same item can sit on more than one cart line). Items that allow negative stock or do
-- not track stock are not checked.
-- Edits the live body in place (production's body differs from the repo files); same signature keeps the grants.

do $$
declare
  definition text;
  rewritten text;
begin
  select pg_get_functiondef('public.create_ecommerce_order(uuid,uuid,uuid,uuid,text,jsonb,jsonb,jsonb,jsonb)'::regprocedure)
  into definition;

  if position('insufficient-stock' in definition) > 0 then
    return; -- already applied
  end if;

  rewritten := regexp_replace(
    definition,
    E'(raise exception ''Checkout lines are required\\.'';\\s+end if;)',
    E'\\1\n\n  if exists (\n'
    || E'    select 1\n'
    || E'    from (\n'
    || E'      select (line->>''item_id'')::uuid as item_id, sum((line->>''quantity'')::numeric) as quantity\n'
    || E'      from jsonb_array_elements(p_lines) as line\n'
    || E'      group by 1\n'
    || E'    ) as requested\n'
    || E'    join public.catalog_items item\n'
    || E'      on item.id = requested.item_id\n'
    || E'     and item.tenant_id = p_tenant_id\n'
    || E'     and item.track_inventory\n'
    || E'     and not coalesce(item.allow_negative_stock, false)\n'
    || E'    where requested.quantity > coalesce((\n'
    || E'      select sum(stock.quantity_available_to_sell)\n'
    || E'      from public.get_available_to_sell(p_tenant_id, nullif(v_storefront.checkout_config->>''default_branch_id'', '''')::uuid) as stock\n'
    || E'      where stock.item_id = requested.item_id\n'
    || E'    ), 0)\n'
    || E'  ) then\n'
    || E'    raise exception ''insufficient-stock'';\n'
    || E'  end if;'
  );

  if rewritten = definition then
    raise exception 'Checkout lines check not found in create_ecommerce_order';
  end if;
  execute rewritten;
end
$$;
