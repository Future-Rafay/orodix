-- create_ecommerce_order matched an existing customer by email and then overwrote that customer's name, phone,
-- locale and billing/shipping addresses with whatever an anonymous shopper typed. Anyone who knew a B2B
-- customer's email could change the address on all of that customer's future invoices.
-- The order still links to the existing customer, and the entered details stay on the order snapshot
-- (customer_payload and its addresses); only the master record is no longer changed.

do $$
declare
  fn_oid oid;
  definition text;
  rewritten text;
begin
  select p.oid into fn_oid
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.proname = 'create_ecommerce_order';

  definition := pg_get_functiondef(fn_oid);
  if position('update public.customers' in definition) = 0 then
    return; -- already applied
  end if;

  -- Edits the live body in place (production's body differs from the repo files).
  rewritten := regexp_replace(
    definition,
    '(v_customer_id := v_customer\.id;)\s*update public\.customers.*?where id = v_customer_id;',
    E'\\1\n    -- Existing customers are not modified by anonymous checkout; the order snapshot keeps the entered details.'
  );
  if rewritten = definition or position('update public.customers' in rewritten) > 0 then
    raise exception 'Customer update block not found in create_ecommerce_order';
  end if;
  execute rewritten;
end
$$;
