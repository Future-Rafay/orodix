-- Audit 2026-12-04, findings 1 and 3.
--
-- 1. get_available_to_sell ran with full rights and anyone holding the public anon key could call it,
--    reading any tenant's stock. The app only calls it with the service role.
--    open_pos_register_session and log_pos_cash_drawer_open are not called by the app at all, and
--    trusted a caller-supplied p_actor_id, so they are made server-only as well.
-- 2. post_inventory_adjustment is called with the signed-in user's client: its actor is now always
--    auth.uid(), so a caller cannot record a movement in another user's name.
-- 3. Row rules were wider than the server rules:
--    - managers could update an issued invoice directly (totals, status, paid amount);
--    - staff could insert or change refunds, returns, return lines and cash movements directly,
--      skipping the manager approval the server requires for refunds.
--    Every app write to these tables goes through the service role or a SECURITY DEFINER function,
--    so the direct write rules are removed (reads stay). Drafts stay editable by managers.

revoke execute on function public.get_available_to_sell(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.open_pos_register_session(uuid, uuid, uuid, numeric, text) from public, anon, authenticated;
revoke execute on function public.log_pos_cash_drawer_open(uuid, uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.get_available_to_sell(uuid, uuid) to service_role;
grant execute on function public.open_pos_register_session(uuid, uuid, uuid, numeric, text) to service_role;
grant execute on function public.log_pos_cash_drawer_open(uuid, uuid, uuid, uuid, text) to service_role;

do $$
declare
  definition text;
  rewritten text;
begin
  select pg_get_functiondef('public.post_inventory_adjustment(uuid,uuid,uuid,uuid,uuid,numeric,text,text,text)'::regprocedure)
  into definition;

  if position('p_actor_id := auth.uid();' in definition) > 0 then
    return; -- already applied
  end if;

  rewritten := regexp_replace(
    definition,
    E'begin\\s+if not public\\.has_any_tenant_role\\(p_tenant_id,',
    E'begin\n  p_actor_id := auth.uid();\n\n  if not public.has_any_tenant_role(p_tenant_id,'
  );
  if rewritten = definition then
    raise exception 'Role check not found in post_inventory_adjustment';
  end if;
  execute rewritten;
end
$$;

alter policy tenant_manager_can_update_invoices on public.invoices
  using (
    public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
    and status = 'draft'
  );

drop policy if exists tenant_staff_can_manage_refunds on public.refunds;
drop policy if exists tenant_managers_can_manage_returns on public.returns;
drop policy if exists tenant_managers_can_manage_return_lines on public.return_lines;
drop policy if exists tenant_manager_can_manage_pos_cash_movements on public.pos_cash_movements;
drop policy if exists tenant_staff_can_insert_pos_cash_movements on public.pos_cash_movements;
