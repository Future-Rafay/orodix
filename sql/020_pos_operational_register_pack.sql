create unique index if not exists pos_register_sessions_one_open_per_terminal_idx
  on public.pos_register_sessions (tenant_id, terminal_id)
  where status = 'open';

create or replace function public.reprint_pos_receipt(
  p_tenant_id uuid,
  p_sales_document_id uuid,
  p_actor_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_metadata record;
begin
  if not public.has_any_tenant_role(p_tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]) then
    raise exception 'Forbidden';
  end if;

  select *
  into v_metadata
  from public.pos_sale_metadata
  where tenant_id = p_tenant_id
    and sales_document_id = p_sales_document_id
  for update;

  if v_metadata.id is null then
    raise exception 'POS sale metadata not found.';
  end if;

  update public.pos_sale_metadata
  set receipt_reprint_count = receipt_reprint_count + 1,
      receipt_printed_at = coalesce(receipt_printed_at, timezone('utc', now())),
      updated_at = timezone('utc', now())
  where id = v_metadata.id;

  insert into public.activity_log (tenant_id, entity_type, entity_id, action_type, actor_id, metadata)
  values (
    p_tenant_id,
    'invoice',
    p_sales_document_id,
    'receipt_reprinted',
    p_actor_id,
    jsonb_build_object('terminal_id', v_metadata.terminal_id)
  );
end;
$$;
