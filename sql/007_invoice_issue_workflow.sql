create table if not exists public.invoice_workflow_settings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null unique references public.tenants (id) on delete cascade,
  post_stock_on_issue boolean not null default true,
  issued_template_version text not null default 'v1',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists invoice_workflow_settings_tenant_idx
  on public.invoice_workflow_settings (tenant_id);

alter table public.invoice_workflow_settings enable row level security;

drop policy if exists tenant_members_can_select_invoice_workflow_settings on public.invoice_workflow_settings;
create policy tenant_members_can_select_invoice_workflow_settings
on public.invoice_workflow_settings
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_manager_can_insert_invoice_workflow_settings on public.invoice_workflow_settings;
create policy tenant_manager_can_insert_invoice_workflow_settings
on public.invoice_workflow_settings
for insert
to authenticated
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

drop policy if exists tenant_manager_can_update_invoice_workflow_settings on public.invoice_workflow_settings;
create policy tenant_manager_can_update_invoice_workflow_settings
on public.invoice_workflow_settings
for update
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

drop policy if exists tenant_owner_admin_can_delete_invoice_workflow_settings on public.invoice_workflow_settings;
create policy tenant_owner_admin_can_delete_invoice_workflow_settings
on public.invoice_workflow_settings
for delete
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

insert into public.invoice_workflow_settings (tenant_id, post_stock_on_issue, issued_template_version)
select t.id, true, 'v1'
from public.tenants t
where not exists (
  select 1
  from public.invoice_workflow_settings settings
  where settings.tenant_id = t.id
);

drop trigger if exists touch_invoice_workflow_settings_updated_at on public.invoice_workflow_settings;
create trigger touch_invoice_workflow_settings_updated_at
before update on public.invoice_workflow_settings
for each row
execute function public.touch_updated_at();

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
  movement jsonb;
  line_snapshot jsonb;
begin
  select *
  into v_invoice
  from public.invoices
  where id = p_invoice_id
  for update;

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

  update public.invoices
  set document_number = v_document_number,
      snapshot_data = p_snapshot,
      subtotal_amount = p_subtotal,
      discount_amount = p_discount,
      tax_amount = p_tax,
      fee_amount = p_fees,
      total_amount = p_total,
      balance_amount = p_balance,
      status = 'issued',
      issued_at = timezone('utc', now()),
      issued_by = p_actor_id,
      updated_at = timezone('utc', now())
  where id = p_invoice_id;

  if p_line_snapshots is not null then
    for line_snapshot in select * from jsonb_array_elements(p_line_snapshots)
    loop
      update public.invoice_lines
      set description = coalesce(line_snapshot->>'description', description),
          quantity = coalesce((line_snapshot->>'quantity')::numeric, quantity),
          unit_snapshot = coalesce(line_snapshot->>'unitSnapshot', unit_snapshot),
          unit_price = coalesce((line_snapshot->>'unitPrice')::numeric, unit_price),
          discount_type = coalesce(line_snapshot->>'discountType', discount_type),
          discount_value = coalesce((line_snapshot->>'discountValue')::numeric, discount_value),
          tax_rate = coalesce((line_snapshot->>'taxRate')::numeric, tax_rate),
          line_subtotal = coalesce((line_snapshot->>'lineSubtotal')::numeric, line_subtotal),
          line_discount_amount = coalesce((line_snapshot->>'lineDiscountAmount')::numeric, line_discount_amount),
          line_tax_amount = coalesce((line_snapshot->>'lineTaxAmount')::numeric, line_tax_amount),
          line_total = coalesce((line_snapshot->>'lineTotal')::numeric, line_total),
          line_snapshot = line_snapshot
      where invoice_id = p_invoice_id
        and sort_order = coalesce((line_snapshot->>'sortOrder')::integer, 0);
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
    for movement in select * from jsonb_array_elements(p_inventory_movements)
    loop
      insert into public.inventory_movements (
        tenant_id,
        branch_id,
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
        (movement->>'item_id')::uuid,
        'invoice_sale',
        'invoice',
        (movement->>'quantity_delta')::numeric,
        movement->>'unit_snapshot',
        'invoice',
        p_invoice_id,
        movement->'metadata',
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

create or replace function public.apply_invoice_payment(
  p_invoice_id uuid,
  p_actor_id uuid,
  p_payment_date date,
  p_payment_method text,
  p_amount numeric,
  p_reference text,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invoice record;
  v_payment_id uuid;
  v_paid numeric;
  v_balance numeric;
  v_status text;
begin
  select *
  into v_invoice
  from public.invoices
  where id = p_invoice_id
  for update;

  if v_invoice.status = 'draft' then
    raise exception 'Draft invoices cannot receive payments.';
  end if;

  if p_amount <= 0 then
    raise exception 'Payment amount must be positive.';
  end if;

  if p_amount > greatest(v_invoice.total_amount - v_invoice.paid_amount, 0) then
    raise exception 'Payment amount exceeds outstanding balance.';
  end if;

  insert into public.invoice_payments (
    tenant_id,
    invoice_id,
    payment_date,
    payment_method,
    amount,
    reference,
    notes,
    created_by
  )
  values (
    v_invoice.tenant_id,
    p_invoice_id,
    p_payment_date,
    p_payment_method,
    p_amount,
    p_reference,
    p_notes,
    p_actor_id
  )
  returning id into v_payment_id;

  select coalesce(sum(amount), 0)
  into v_paid
  from public.invoice_payments
  where invoice_id = p_invoice_id;

  v_balance := greatest(v_invoice.total_amount - v_paid, 0);
  v_status := public.calculate_invoice_status(v_invoice.total_amount, v_paid, v_invoice.due_date, v_invoice.status);

  update public.invoices
  set paid_amount = v_paid,
      balance_amount = v_balance,
      status = v_status,
      updated_at = timezone('utc', now())
  where id = p_invoice_id;

  insert into public.invoice_status_history (tenant_id, invoice_id, status, note, created_by)
  values (v_invoice.tenant_id, p_invoice_id, v_status, 'Payment recorded', p_actor_id);

  insert into public.activity_log (tenant_id, entity_type, entity_id, action_type, actor_id, metadata)
  values (
    v_invoice.tenant_id,
    'invoice',
    p_invoice_id,
    'payment_recorded',
    p_actor_id,
    jsonb_build_object(
      'payment_id', v_payment_id,
      'allocated_amount', p_amount,
      'payment_method', p_payment_method,
      'balance_amount', v_balance,
      'status', v_status
    )
  );

  return v_payment_id;
end;
$$;

create or replace function public.log_invoice_reminder(
  p_invoice_id uuid,
  p_actor_id uuid,
  p_locale_snapshot text,
  p_fee_amount numeric,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invoice record;
  v_level integer;
  v_reminder_id uuid;
begin
  select *
  into v_invoice
  from public.invoices
  where id = p_invoice_id
  for update;

  if v_invoice.status = 'draft' then
    raise exception 'Draft invoices cannot receive reminders.';
  end if;

  if coalesce(v_invoice.balance_amount, 0) <= 0 then
    raise exception 'Paid invoices cannot receive reminders.';
  end if;

  select coalesce(max(reminder_level), 0) + 1
  into v_level
  from public.reminder_logs
  where invoice_id = p_invoice_id;

  insert into public.reminder_logs (
    tenant_id,
    invoice_id,
    reminder_level,
    locale_snapshot,
    fee_amount,
    notes,
    created_by
  )
  values (
    v_invoice.tenant_id,
    p_invoice_id,
    v_level,
    p_locale_snapshot,
    p_fee_amount,
    p_notes,
    p_actor_id
  )
  returning id into v_reminder_id;

  update public.invoices
  set fee_amount = fee_amount + p_fee_amount,
      total_amount = subtotal_amount - discount_amount + tax_amount + fee_amount + p_fee_amount,
      balance_amount = greatest((subtotal_amount - discount_amount + tax_amount + fee_amount + p_fee_amount) - paid_amount, 0),
      status = public.calculate_invoice_status((subtotal_amount - discount_amount + tax_amount + fee_amount + p_fee_amount), paid_amount, due_date, status),
      updated_at = timezone('utc', now())
  where id = p_invoice_id;

  insert into public.invoice_status_history (tenant_id, invoice_id, status, note, created_by)
  values (v_invoice.tenant_id, p_invoice_id, 'overdue', 'Reminder sent', p_actor_id);

  insert into public.activity_log (tenant_id, entity_type, entity_id, action_type, actor_id, metadata)
  values (
    v_invoice.tenant_id,
    'invoice',
    p_invoice_id,
    'reminder_sent',
    p_actor_id,
    jsonb_build_object(
      'reminder_id', v_reminder_id,
      'reminder_level', v_level,
      'locale_snapshot', p_locale_snapshot,
      'locale_code', p_locale_snapshot,
      'fee_amount', p_fee_amount
    )
  );

  return v_reminder_id;
end;
$$;
