-- SECURITY DEFINER functions bypass RLS. Postgres grants EXECUTE to PUBLIC by default and Supabase exposes every
-- function over its REST API with the public anon key, so anyone could create paid orders, record payments or
-- issue invoices for any tenant. The app calls these only from the server with the service-role client.

do $$
declare
  fn regprocedure;
begin
  for fn in
    select p.oid::regprocedure
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in (
        'allocate_document_number',
        'apply_invoice_payment',
        'close_pos_register_session',
        'complete_pos_sale',
        'create_ecommerce_order',
        'finalize_invoice_issue',
        'log_invoice_reminder',
        'onboard_new_tenant',
        'reprint_pos_receipt'
      )
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;

  -- Called with the signed-in user's client (post_inventory_adjustment) or not called by this app yet:
  -- only anonymous access is removed.
  for fn in
    select p.oid::regprocedure
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('post_inventory_adjustment', 'open_pos_register_session', 'log_pos_cash_drawer_open')
  loop
    execute format('revoke execute on function %s from public, anon', fn);
    execute format('grant execute on function %s to authenticated, service_role', fn);
  end loop;
end
$$;
