-- Run after every migration (read-only). Fails if a SECURITY DEFINER function, which runs with the
-- owner's full rights, can be called with the public anon key or a user's own login without being on
-- the allow-list below. A new function gets PUBLIC execute by default, so this catches a missed revoke.
--
--   psql ... -X -v ON_ERROR_STOP=1 -f sql/checks/public_functions.sql
--
-- Allow-list: only functions that check the caller themselves (auth.uid()) or reveal nothing.
--   is_tenant_member, has_tenant_role, has_any_tenant_role: used inside RLS rules, about the caller only.
--   tenant_today: returns a date.
--   rls_auto_enable: an event trigger; it cannot be called directly.
--   post_inventory_adjustment: checks the caller's role and records auth.uid() as the actor.

do $$
declare
  unexpected text;
begin
  select string_agg(p.oid::regprocedure::text, ', ' order by p.proname)
  into unexpected
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.prosecdef
    and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))
    and p.proname not in (
      'is_tenant_member',
      'has_tenant_role',
      'has_any_tenant_role',
      'tenant_today',
      'rls_auto_enable',
      'post_inventory_adjustment'
    );

  if unexpected is not null then
    raise exception 'SECURITY DEFINER functions open to anon/authenticated: %', unexpected
      using hint = 'revoke execute on function ... from public, anon, authenticated; grant execute ... to service_role;';
  end if;

  raise notice 'public_functions check passed';
end
$$;
