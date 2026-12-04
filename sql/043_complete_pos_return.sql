-- Audit 2026-12-04, finding 4.
-- A POS return was five separate writes from the app (return, lines, restock, refund, cash movement).
-- A failure halfway left stock, refunds and the cash drawer out of step, some errors were only logged,
-- and two tills could return the same sale line at the same moment.
-- This function does it all in one transaction. It locks the original sale first, re-checks the
-- quantities still returnable under that lock, and takes item and refund price from the sale lines.
-- Called only by the server (service role) after it has checked the user's permission.

create or replace function public.complete_pos_return(
  p_tenant_id uuid,
  p_actor_id uuid,
  p_source_sales_document_id uuid,
  p_terminal_id uuid,
  p_register_session_id uuid,
  p_refund_method text,
  p_reason text,
  p_lines jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invoice record;
  v_terminal record;
  v_return_id uuid;
  v_return_created_at timestamptz;
  v_refund_id uuid;
  v_refund_total numeric := 0;
  v_pays_refund boolean := p_refund_method not in ('no_refund', 'exchange');
  v_line record;
begin
  if not public.actor_has_tenant_role(p_tenant_id, p_actor_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]) then
    raise exception 'forbidden';
  end if;

  if p_lines is null or jsonb_array_length(p_lines) = 0 then
    raise exception 'return-lines-required';
  end if;

  -- Serializes returns of the same sale: the second one waits and then sees the first one's lines.
  select id, tenant_id
  into v_invoice
  from public.invoices
  where id = p_source_sales_document_id
    and tenant_id = p_tenant_id
    and sales_channel = 'pos'
  for update;

  if v_invoice.id is null then
    raise exception 'sale-not-found';
  end if;

  select id, branch_id
  into v_terminal
  from public.pos_terminals
  where id = p_terminal_id
    and tenant_id = p_tenant_id;

  if v_terminal.id is null then
    raise exception 'terminal-not-found';
  end if;

  if p_refund_method = 'cash' and p_register_session_id is null then
    raise exception 'open-session-required';
  end if;

  if p_register_session_id is not null and not exists (
    select 1
    from public.pos_register_sessions
    where id = p_register_session_id
      and tenant_id = p_tenant_id
      and terminal_id = p_terminal_id
      and status = 'open'
  ) then
    raise exception 'open-session-required';
  end if;

  drop table if exists pos_return_lines;
  create temporary table pos_return_lines on commit drop as
  select
    requested.source_line_id,
    requested.quantity,
    requested.restock_condition,
    sale_line.item_id,
    item.track_inventory,
    coalesce(item.unit_of_measure, sale_line.unit_snapshot, 'pc') as unit_snapshot,
    case
      when sale_line.quantity > 0 then round(sale_line.line_total / sale_line.quantity, 2)
      else 0
    end as unit_refund,
    sale_line.quantity as quantity_sold
  from (
    select
      (entry->>'source_line_id')::uuid as source_line_id,
      (entry->>'quantity')::numeric as quantity,
      entry->>'restock_condition' as restock_condition
    from jsonb_array_elements(p_lines) as entry
  ) as requested
  left join public.invoice_lines sale_line
    on sale_line.id = requested.source_line_id
   and sale_line.invoice_id = v_invoice.id
   and sale_line.tenant_id = p_tenant_id
  left join public.catalog_items item
    on item.id = sale_line.item_id;

  if exists (select 1 from pos_return_lines where item_id is null or quantity is null or quantity <= 0) then
    raise exception 'return-line-invalid';
  end if;

  -- Total requested per sale line (the same line may be listed twice) against what is still returnable.
  if exists (
    select 1
    from (
      select source_line_id, max(quantity_sold) as quantity_sold, sum(quantity) as requested
      from pos_return_lines
      group by source_line_id
    ) as per_line
    where per_line.requested > per_line.quantity_sold - coalesce((
      select sum(done.quantity_returned)
      from public.return_lines done
      where done.source_sales_document_line_id = per_line.source_line_id
    ), 0)
  ) then
    raise exception 'return-quantity-exceeds-sold';
  end if;

  if v_pays_refund then
    select coalesce(sum(quantity * unit_refund), 0) into v_refund_total from pos_return_lines;
  end if;

  insert into public.returns (
    tenant_id, source_sales_document_id, source_channel, branch_id, return_method, status, reason_code, created_by, notes
  )
  values (
    p_tenant_id,
    v_invoice.id,
    'pos',
    v_terminal.branch_id,
    case p_refund_method when 'exchange' then 'exchange' when 'store_credit' then 'store_credit' else 'restock_and_refund' end,
    'completed',
    nullif(p_reason, ''),
    p_actor_id,
    nullif(p_reason, '')
  )
  returning id, created_at into v_return_id, v_return_created_at;

  insert into public.return_lines (
    tenant_id, return_id, source_sales_document_line_id, item_id, quantity_returned, quantity_restocked,
    refund_amount, restock_condition, reason_code
  )
  select
    p_tenant_id,
    v_return_id,
    source_line_id,
    item_id,
    quantity,
    case when restock_condition = 'sellable' then quantity else 0 end,
    case when v_pays_refund then quantity * unit_refund else 0 end,
    restock_condition,
    nullif(p_reason, '')
  from pos_return_lines;

  insert into public.inventory_movements (
    tenant_id, branch_id, item_id, movement_type, channel, quantity_delta, unit_snapshot,
    source_document_type, source_document_id, metadata, created_by
  )
  select
    p_tenant_id,
    v_terminal.branch_id,
    item_id,
    'return_in',
    'pos',
    quantity,
    unit_snapshot,
    'return',
    v_return_id,
    jsonb_build_object('source_sales_document_id', v_invoice.id, 'restock_condition', restock_condition),
    p_actor_id
  from pos_return_lines
  where track_inventory and restock_condition = 'sellable';

  insert into public.refunds (
    tenant_id, return_id, source_sales_document_id, branch_id, terminal_id, register_session_id,
    refund_method, amount, reason, processed_by, payload
  )
  values (
    p_tenant_id,
    v_return_id,
    v_invoice.id,
    v_terminal.branch_id,
    v_terminal.id,
    p_register_session_id,
    p_refund_method,
    v_refund_total,
    nullif(p_reason, ''),
    p_actor_id,
    jsonb_build_object('line_count', jsonb_array_length(p_lines))
  )
  returning id into v_refund_id;

  if p_refund_method = 'cash' and v_refund_total > 0 then
    insert into public.pos_cash_movements (
      tenant_id, branch_id, terminal_id, register_session_id, movement_type, amount, currency_code,
      performed_by, reason, source_document_id
    )
    values (
      p_tenant_id,
      v_terminal.branch_id,
      v_terminal.id,
      p_register_session_id,
      'cash_refund',
      v_refund_total,
      'CHF',
      p_actor_id,
      coalesce(nullif(p_reason, ''), 'POS return refund'),
      v_invoice.id
    );
  end if;

  insert into public.activity_log (tenant_id, entity_type, entity_id, action_type, actor_id, metadata)
  values (
    p_tenant_id,
    'return',
    v_return_id,
    'pos_return_completed',
    p_actor_id,
    jsonb_build_object(
      'refund_id', v_refund_id,
      'refund_method', p_refund_method,
      'refund_amount', v_refund_total,
      'source_sales_document_id', v_invoice.id
    )
  );

  return jsonb_build_object(
    'return_id', v_return_id,
    'created_at', v_return_created_at,
    'refund_id', v_refund_id,
    'refund_amount', v_refund_total
  );
end;
$$;

revoke execute on function public.complete_pos_return(uuid, uuid, uuid, uuid, uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.complete_pos_return(uuid, uuid, uuid, uuid, uuid, text, text, jsonb) to service_role;
