create or replace function public.finalize_invoice_issue(
  p_invoice_id uuid,
  p_actor_id uuid,
  p_sequence_key text,
  p_snapshot jsonb,
  p_line_snapshots jsonb,
  p_subtotal numeric,
  p_discount numeric,
  p_tax numeric,
  p_fees numeric,
  p_total numeric,
  p_balance numeric,
  p_usage_month date,
  p_inventory_movements jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invoice record;
  v_next_number bigint;
  v_prefix text;
  v_document_number text;
  v_default_location_id uuid;
  v_movement jsonb;
  v_line_snapshot jsonb;
begin
  select *
  into v_invoice
  from public.invoices
  where id = p_invoice_id
  for update;

  if v_invoice.id is null then
    raise exception 'Invoice not found.';
  end if;

  if not exists (
    select 1
    from public.tenant_memberships membership
    where membership.tenant_id = v_invoice.tenant_id
      and membership.user_id = p_actor_id
      and membership.role in ('owner', 'admin', 'manager')
  ) then
    raise exception 'Forbidden';
  end if;

  if v_invoice.status <> 'draft' then
    raise exception 'Only draft invoices can be issued.';
  end if;

  insert into public.document_sequences (tenant_id, sequence_key, prefix, next_number)
  values (v_invoice.tenant_id, p_sequence_key, 'INV', 1)
  on conflict (tenant_id, sequence_key) do nothing;

  update public.document_sequences
  set next_number = next_number + 1,
      updated_at = timezone('utc', now())
  where tenant_id = v_invoice.tenant_id
    and sequence_key = p_sequence_key
  returning next_number - 1, prefix into v_next_number, v_prefix;

  if v_next_number is null then
    raise exception 'Document sequence allocation failed.';
  end if;

  v_document_number := v_prefix || '-' || lpad(v_next_number::text, 6, '0');

  select location.id
  into v_default_location_id
  from public.inventory_locations location
  where location.branch_id = v_invoice.branch_id
    and location.is_default = true
    and location.is_active = true
  order by location.created_at asc
  limit 1;

  update public.invoices
  set document_number = v_document_number,
      snapshot_data = p_snapshot,
      subtotal_amount = p_subtotal,
      discount_amount = p_discount,
      tax_amount = p_tax,
      fee_amount = p_fees,
      total_amount = p_total,
      balance_amount = greatest(p_balance, 0),
      status = 'issued',
      issued_at = timezone('utc', now()),
      issued_by = p_actor_id,
      updated_at = timezone('utc', now())
  where id = p_invoice_id;

  if p_line_snapshots is not null then
    for v_line_snapshot in select * from jsonb_array_elements(p_line_snapshots)
    loop
      update public.invoice_lines
      set description = coalesce(v_line_snapshot->>'description', description),
          quantity = coalesce((v_line_snapshot->>'quantity')::numeric, quantity),
          unit_snapshot = coalesce(v_line_snapshot->>'unitSnapshot', unit_snapshot),
          unit_price = coalesce((v_line_snapshot->>'unitPrice')::numeric, unit_price),
          discount_type = coalesce(v_line_snapshot->>'discountType', discount_type),
          discount_value = coalesce((v_line_snapshot->>'discountValue')::numeric, discount_value),
          tax_rate = coalesce((v_line_snapshot->>'taxRate')::numeric, tax_rate),
          line_subtotal = coalesce((v_line_snapshot->>'lineSubtotal')::numeric, line_subtotal),
          line_discount_amount = coalesce((v_line_snapshot->>'lineDiscountAmount')::numeric, line_discount_amount),
          line_tax_amount = coalesce((v_line_snapshot->>'lineTaxAmount')::numeric, line_tax_amount),
          line_total = coalesce((v_line_snapshot->>'lineTotal')::numeric, line_total),
          line_snapshot = v_line_snapshot
      where invoice_id = p_invoice_id
        and sort_order = coalesce((v_line_snapshot->>'sortOrder')::integer, 0);
    end loop;
  end if;

  insert into public.invoice_status_history (tenant_id, invoice_id, status, note, created_by)
  values (v_invoice.tenant_id, p_invoice_id, 'issued', 'Invoice issued', p_actor_id);

  insert into public.subscription_usage_counters (tenant_id, usage_month, invoices_issued)
  values (v_invoice.tenant_id, p_usage_month, 1)
  on conflict (tenant_id, usage_month)
  do update set invoices_issued = public.subscription_usage_counters.invoices_issued + 1,
                updated_at = timezone('utc', now());

  if p_inventory_movements is not null then
    for v_movement in select * from jsonb_array_elements(p_inventory_movements)
    loop
      insert into public.inventory_movements (
        tenant_id,
        branch_id,
        location_id,
        item_id,
        movement_type,
        channel,
        quantity_delta,
        unit_snapshot,
        source_document_type,
        source_document_id,
        metadata,
        created_by
      )
      values (
        v_invoice.tenant_id,
        v_invoice.branch_id,
        coalesce((v_movement->>'location_id')::uuid, v_default_location_id),
        (v_movement->>'item_id')::uuid,
        'invoice_sale',
        'invoice',
        (v_movement->>'quantity_delta')::numeric,
        v_movement->>'unit_snapshot',
        'invoice',
        p_invoice_id,
        v_movement->'metadata',
        p_actor_id
      );
    end loop;
  end if;

  insert into public.activity_log (tenant_id, entity_type, entity_id, action_type, actor_id, metadata)
  values (
    v_invoice.tenant_id,
    'invoice',
    p_invoice_id,
    'invoice_issued',
    p_actor_id,
    jsonb_build_object(
      'document_number', v_document_number,
      'total_amount', p_total,
      'locale_code', p_snapshot->>'locale_code',
      'template_version', p_snapshot->>'templateVersion',
      'inventory_posted', coalesce(jsonb_array_length(p_inventory_movements), 0)
    )
  );
end;
$$;
