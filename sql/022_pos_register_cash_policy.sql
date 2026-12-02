drop policy if exists tenant_staff_can_insert_pos_cash_movements on public.pos_cash_movements;
create policy tenant_staff_can_insert_pos_cash_movements
on public.pos_cash_movements
for insert
to authenticated
with check (
  public.has_any_tenant_role(
    tenant_id,
    array['owner', 'admin', 'manager', 'staff']::public.app_role[]
  )
);
