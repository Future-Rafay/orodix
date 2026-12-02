create table if not exists public.tenant_subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null unique references public.tenants (id) on delete cascade,
  monthly_invoice_quota integer not null default 250,
  status text not null default 'active' check (status in ('active', 'past_due', 'cancelled')),
  current_period_start date not null default date_trunc('month', timezone('utc', now()))::date,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.subscription_usage_counters (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  usage_month date not null,
  invoices_issued integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, usage_month)
);

create table if not exists public.document_sequences (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  sequence_key text not null,
  prefix text not null default 'INV',
  next_number bigint not null default 1,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, sequence_key)
);

create table if not exists public.reminder_settings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null unique references public.tenants (id) on delete cascade,
  default_fee numeric(14,2) not null default 0,
  interval_days integer not null default 7,
  sender_name text null,
  sender_email text null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  branch_id uuid not null references public.branches (id) on delete restrict,
  customer_id uuid not null references public.customers (id) on delete restrict,
  status text not null default 'draft' check (status in ('draft', 'issued', 'partially_paid', 'paid', 'overdue')),
  document_number text null,
  issue_date date not null,
  due_date date not null,
  document_locale text not null check (document_locale in ('en', 'de', 'fr')),
  reference_number text null,
  customer_note text null,
  internal_note text null,
  currency_code text not null default 'CHF',
  subtotal_amount numeric(14,2) not null default 0,
  discount_amount numeric(14,2) not null default 0,
  tax_amount numeric(14,2) not null default 0,
  fee_amount numeric(14,2) not null default 0,
  total_amount numeric(14,2) not null default 0,
  paid_amount numeric(14,2) not null default 0,
  balance_amount numeric(14,2) not null default 0,
  reminder_fee_override numeric(14,2) null,
  issued_at timestamptz null,
  issued_by uuid null references auth.users (id) on delete set null,
  snapshot_data jsonb null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  sort_order integer not null default 0,
  item_id uuid null references public.catalog_items (id) on delete set null,
  description text not null,
  quantity numeric(14,3) not null,
  unit_snapshot text not null,
  unit_price numeric(14,2) not null,
  discount_type text not null default 'percent' check (discount_type in ('percent', 'fixed')),
  discount_value numeric(14,2) not null default 0,
  tax_profile_id uuid not null references public.tax_profiles (id) on delete restrict,
  tax_rate numeric(8,2) not null default 0,
  line_subtotal numeric(14,2) not null default 0,
  line_discount_amount numeric(14,2) not null default 0,
  line_tax_amount numeric(14,2) not null default 0,
  line_total numeric(14,2) not null default 0,
  line_snapshot jsonb null,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.invoice_status_history (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  status text not null,
  note text null,
  created_by uuid null references auth.users (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.invoice_payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  payment_date date not null,
  payment_method text not null,
  amount numeric(14,2) not null,
  reference text null,
  notes text null,
  created_by uuid null references auth.users (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.reminder_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  reminder_level integer not null default 1,
  locale_snapshot text not null check (locale_snapshot in ('en', 'de', 'fr')),
  fee_amount numeric(14,2) not null default 0,
  notes text null,
  created_by uuid null references auth.users (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  branch_id uuid not null references public.branches (id) on delete restrict,
  item_id uuid not null references public.catalog_items (id) on delete restrict,
  movement_type text not null,
  channel text not null,
  quantity_delta numeric(14,3) not null,
  unit_snapshot text not null,
  source_document_type text not null,
  source_document_id uuid not null,
  metadata jsonb null,
  created_by uuid null references auth.users (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.tenant_subscriptions enable row level security;
alter table public.subscription_usage_counters enable row level security;
alter table public.document_sequences enable row level security;
alter table public.reminder_settings enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_lines enable row level security;
alter table public.invoice_status_history enable row level security;
alter table public.invoice_payments enable row level security;
alter table public.reminder_logs enable row level security;
alter table public.inventory_movements enable row level security;

create or replace function public.calculate_invoice_status(
  p_total numeric,
  p_paid numeric,
  p_due_date date,
  p_current_status text
)
returns text
language plpgsql
stable
set search_path = public
as $$
begin
  if coalesce(p_paid, 0) >= coalesce(p_total, 0) and coalesce(p_total, 0) > 0 then
    return 'paid';
  end if;

  if coalesce(p_paid, 0) > 0 then
    return 'partially_paid';
  end if;

  if p_current_status = 'draft' then
    return 'draft';
  end if;

  if p_due_date < timezone('utc', now())::date then
    return 'overdue';
  end if;

  return 'issued';
end;
$$;

create or replace function public.allocate_document_number(
  p_tenant_id uuid,
  p_sequence_key text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_next_number bigint;
  v_prefix text;
begin
  insert into public.document_sequences (tenant_id, sequence_key, prefix, next_number)
  values (p_tenant_id, p_sequence_key, 'INV', 1)
  on conflict (tenant_id, sequence_key) do nothing;

  update public.document_sequences
  set next_number = next_number + 1,
      updated_at = timezone('utc', now())
  where tenant_id = p_tenant_id
    and sequence_key = p_sequence_key
  returning next_number - 1, prefix into v_next_number, v_prefix;

  return v_prefix || '-' || lpad(v_next_number::text, 6, '0');
end;
$$;

create or replace function public.finalize_invoice_issue(
  p_invoice_id uuid,
  p_actor_id uuid,
  p_document_number text,
  p_snapshot jsonb,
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
  v_usage_exists boolean;
  movement jsonb;
begin
  select *
  into v_invoice
  from public.invoices
  where id = p_invoice_id
  for update;

  if v_invoice.status <> 'draft' then
    raise exception 'Only draft invoices can be issued.';
  end if;

  update public.invoices
  set document_number = p_document_number,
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

  return v_reminder_id;
end;
$$;

insert into public.tenant_subscriptions (tenant_id)
select t.id
from public.tenants t
where not exists (
  select 1 from public.tenant_subscriptions ts where ts.tenant_id = t.id
);

insert into public.document_sequences (tenant_id, sequence_key, prefix, next_number)
select t.id, 'invoice', 'INV', 1
from public.tenants t
where not exists (
  select 1 from public.document_sequences ds where ds.tenant_id = t.id and ds.sequence_key = 'invoice'
);

insert into public.reminder_settings (tenant_id, default_fee, interval_days)
select t.id, 0, 7
from public.tenants t
where not exists (
  select 1 from public.reminder_settings rs where rs.tenant_id = t.id
);

create or replace function public.onboard_new_tenant(
  p_user_id uuid,
  p_company_name text,
  p_slug text,
  p_default_locale text
)
returns table (tenant_id uuid, branch_id uuid)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_branch_id uuid;
begin
  select tm.tenant_id
  into v_tenant_id
  from public.tenant_memberships tm
  where tm.user_id = p_user_id
  order by tm.created_at asc
  limit 1;

  if v_tenant_id is null then
    insert into public.tenants (name, slug, default_locale, created_by)
    values (p_company_name, p_slug, p_default_locale, p_user_id)
    returning id into v_tenant_id;

    insert into public.tenant_memberships (tenant_id, user_id, role)
    values (v_tenant_id, p_user_id, 'owner')
    on conflict (tenant_id, user_id) do nothing;

    insert into public.tax_profiles (tenant_id, name, rate_percent)
    values (v_tenant_id, 'Standard VAT', 8.10);

    insert into public.payment_terms (tenant_id, name, days_due)
    values (v_tenant_id, 'Due on receipt', 0);

    insert into public.customer_groups (tenant_id, name)
    values (v_tenant_id, 'Standard');

    insert into public.tenant_subscriptions (tenant_id, monthly_invoice_quota)
    values (v_tenant_id, 250);

    insert into public.document_sequences (tenant_id, sequence_key, prefix, next_number)
    values (v_tenant_id, 'invoice', 'INV', 1);

    insert into public.reminder_settings (tenant_id, default_fee, interval_days)
    values (v_tenant_id, 0, 7);
  end if;

  insert into public.branches (tenant_id, code, name, is_default, created_by)
  values (v_tenant_id, 'MAIN', 'Main Branch', true, p_user_id)
  on conflict (tenant_id, code)
  do update set is_default = true
  returning id into v_branch_id;

  return query
  select v_tenant_id, v_branch_id;
end;
$$;
