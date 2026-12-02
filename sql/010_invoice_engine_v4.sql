alter table public.invoices
  drop constraint if exists invoices_status_check;

alter table public.invoices
  add constraint invoices_status_check
  check (status in (
    'draft',
    'issued',
    'sent',
    'partially_paid',
    'paid',
    'overdue',
    'void',
    'canceled',
    'partially_credited',
    'credited'
  ));

alter table public.invoices
  add column if not exists payment_terms_id uuid null references public.payment_terms (id) on delete set null,
  add column if not exists locale_code text null,
  add column if not exists invoice_discount_type text null check (invoice_discount_type in ('percent', 'fixed')),
  add column if not exists invoice_discount_value numeric(14,2) not null default 0,
  add column if not exists invoice_discount_amount numeric(14,2) not null default 0,
  add column if not exists line_discount_amount_total numeric(14,2) not null default 0,
  add column if not exists sent_at timestamptz null,
  add column if not exists voided_at timestamptz null;

update public.invoices
set locale_code = coalesce(locale_code, document_locale)
where locale_code is null;

alter table public.invoices
  alter column locale_code set default 'en';

create index if not exists invoices_payment_terms_id_idx
  on public.invoices (payment_terms_id);

alter table public.invoice_lines
  add column if not exists line_no integer null,
  add column if not exists line_type text not null default 'item' check (line_type in ('item', 'custom_text', 'fee')),
  add column if not exists source_inventory_location_id uuid null references public.inventory_locations (id) on delete set null,
  add column if not exists metadata jsonb not null default '{}'::jsonb;

update public.invoice_lines
set line_no = coalesce(line_no, sort_order + 1)
where line_no is null;

create index if not exists invoice_lines_source_inventory_location_id_idx
  on public.invoice_lines (source_inventory_location_id);

create table if not exists public.payment_allocations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  payment_id uuid not null references public.invoice_payments (id) on delete cascade,
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  allocated_amount numeric(14,2) not null,
  currency_code text not null default 'CHF',
  created_by uuid null references auth.users (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists payment_allocations_tenant_id_idx
  on public.payment_allocations (tenant_id);

create index if not exists payment_allocations_invoice_id_idx
  on public.payment_allocations (invoice_id);

create index if not exists payment_allocations_payment_id_idx
  on public.payment_allocations (payment_id);

alter table public.payment_allocations enable row level security;

drop policy if exists tenant_members_can_select_payment_allocations on public.payment_allocations;
create policy tenant_members_can_select_payment_allocations
on public.payment_allocations
for select
to authenticated
using (public.is_tenant_member(tenant_id));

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

  if v_invoice.status in ('draft', 'void', 'canceled', 'paid', 'credited') then
    raise exception 'Invoice is not eligible for payment.';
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

  insert into public.payment_allocations (
    tenant_id,
    payment_id,
    invoice_id,
    allocated_amount,
    currency_code,
    created_by
  )
  values (
    v_invoice.tenant_id,
    v_payment_id,
    p_invoice_id,
    p_amount,
    v_invoice.currency_code,
    p_actor_id
  );

  select coalesce(sum(allocated_amount), 0)
  into v_paid
  from public.payment_allocations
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
