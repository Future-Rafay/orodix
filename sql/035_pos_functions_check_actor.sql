-- complete_pos_sale, close_pos_register_session and reprint_pos_receipt checked has_any_tenant_role(), which looks at
-- auth.uid(). The app calls them from the server with the service-role client, where auth.uid() is null, so every
-- POS sale, session close and reprint failed with "Forbidden". Since 032 only the service role may call them, and the
-- server action has already verified the signed-in user, the check now uses the p_actor_id the server passes in.

create or replace function public.actor_has_tenant_role(p_tenant_id uuid, p_actor_id uuid, p_roles public.app_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.tenant_memberships tm
    where tm.tenant_id = p_tenant_id
      and tm.user_id = p_actor_id
      and tm.is_active = true
      and tm.role = any (p_roles)
  );
$$;

revoke execute on function public.actor_has_tenant_role(uuid, uuid, public.app_role[]) from public, anon, authenticated;
grant execute on function public.actor_has_tenant_role(uuid, uuid, public.app_role[]) to service_role;

-- Rewrites only the role check inside the live function bodies (production's bodies differ from the repo files,
-- so they are edited in place rather than replaced). Fails loudly if a body does not contain the expected check.
do $$
declare
  fn record;
  definition text;
  rewritten text;
begin
  for fn in
    select p.oid, p.proname
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('complete_pos_sale', 'close_pos_register_session', 'reprint_pos_receipt')
  loop
    definition := pg_get_functiondef(fn.oid);
    if position('public.actor_has_tenant_role(' in definition) > 0 then
      continue; -- already rewritten
    end if;
    rewritten := replace(definition, 'public.has_any_tenant_role(p_tenant_id,', 'public.actor_has_tenant_role(p_tenant_id, p_actor_id,');
    if rewritten = definition then
      raise exception 'Role check not found in %', fn.proname;
    end if;
    execute rewritten;
  end loop;
end
$$;
