-- POS sales without a customer were booked to the tenant's oldest active customer.
-- They now go to one "Walk-in customer" per tenant (customer_code WALK-IN), created on the first walk-in sale
-- and named in the tenant's default language. Past sales are not moved.
-- Edits only the fallback inside the live body (production's body differs from the repo files); same signature keeps the grants.

do $$
declare
  fn record;
  definition text;
  rewritten text;
begin
  for fn in
    select p.oid
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname = 'complete_pos_sale'
  loop
    definition := pg_get_functiondef(fn.oid);
    if position('''WALK-IN''' in definition) > 0 then
      continue; -- already applied
    end if;

    rewritten := regexp_replace(
      definition,
      'select id\s+into v_customer_id\s+from public\.customers\s+where tenant_id = p_tenant_id\s+and is_active = true\s+order by created_at asc\s+limit 1;',
      $repl$insert into public.customers (tenant_id, customer_code, display_name, preferred_locale)
      select t.id,
             'WALK-IN',
             case t.default_locale when 'de' then 'Laufkunde' when 'fr' then 'Client de passage' else 'Walk-in customer' end,
             t.default_locale
      from public.tenants t
      where t.id = p_tenant_id
      on conflict (tenant_id, customer_code) do nothing;

      select id
      into v_customer_id
      from public.customers
      where tenant_id = p_tenant_id
        and customer_code = 'WALK-IN';$repl$
    );

    if rewritten = definition then
      raise exception 'Oldest-customer fallback not found in complete_pos_sale';
    end if;
    execute rewritten;
  end loop;
end
$$;
