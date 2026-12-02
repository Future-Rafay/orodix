alter table public.inventory_movements
  add column if not exists source_document_line_id uuid null;

create table if not exists public.pos_terminals (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  code text not null,
  name text not null,
  is_active boolean not null default true,
  require_open_session boolean not null default true,
  default_inventory_location_id uuid references public.inventory_locations(id) on delete set null,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, code)
);

create table if not exists public.pos_terminal_device_configs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  terminal_id uuid not null references public.pos_terminals(id) on delete cascade,
  device_type text not null check (device_type in ('receipt_printer','cash_drawer','barcode_scanner','customer_display')),
  config jsonb not null default '{}'::jsonb,
  is_enabled boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.pos_register_sessions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  terminal_id uuid not null references public.pos_terminals(id) on delete cascade,
  opened_by uuid not null references auth.users(id) on delete restrict,
  opened_at timestamptz not null default timezone('utc', now()),
  opening_cash_amount numeric(14,2) not null default 0,
  status text not null check (status in ('open','closed')),
  closed_by uuid references auth.users(id) on delete set null,
  closed_at timestamptz,
  expected_cash_amount numeric(14,2),
  counted_cash_amount numeric(14,2),
  variance_amount numeric(14,2),
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists pos_one_open_session_per_terminal_idx
  on public.pos_register_sessions (terminal_id)
  where status = 'open';

create table if not exists public.pos_cash_movements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  terminal_id uuid not null references public.pos_terminals(id) on delete cascade,
  register_session_id uuid not null references public.pos_register_sessions(id) on delete cascade,
  movement_type text not null check (movement_type in ('opening_float','cash_sale','cash_refund','manual_in','manual_out','closing_count')),
  amount numeric(14,2) not null,
  currency_code text not null,
  performed_by uuid references auth.users(id) on delete set null,
  reason text,
  source_document_id uuid references public.invoices(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.pos_dashboard_layouts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete cascade,
  terminal_id uuid references public.pos_terminals(id) on delete cascade,
  name text not null,
  is_default boolean not null default false,
  layout_schema jsonb not null,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.pos_receipt_configs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete cascade,
  terminal_id uuid references public.pos_terminals(id) on delete cascade,
  name text not null,
  config jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.pos_sale_metadata (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  sales_document_id uuid not null unique references public.invoices(id) on delete cascade,
  terminal_id uuid not null references public.pos_terminals(id) on delete restrict,
  register_session_id uuid not null references public.pos_register_sessions(id) on delete restrict,
  cashier_user_id uuid references auth.users(id) on delete set null,
  receipt_printed_at timestamptz,
  receipt_reprint_count integer not null default 0,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.pos_terminals enable row level security;
alter table public.pos_terminal_device_configs enable row level security;
alter table public.pos_register_sessions enable row level security;
alter table public.pos_cash_movements enable row level security;
alter table public.pos_dashboard_layouts enable row level security;
alter table public.pos_receipt_configs enable row level security;
alter table public.pos_sale_metadata enable row level security;

drop trigger if exists touch_pos_terminals_updated_at on public.pos_terminals;
create trigger touch_pos_terminals_updated_at
before update on public.pos_terminals
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_pos_terminal_device_configs_updated_at on public.pos_terminal_device_configs;
create trigger touch_pos_terminal_device_configs_updated_at
before update on public.pos_terminal_device_configs
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_pos_register_sessions_updated_at on public.pos_register_sessions;
create trigger touch_pos_register_sessions_updated_at
before update on public.pos_register_sessions
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_pos_dashboard_layouts_updated_at on public.pos_dashboard_layouts;
create trigger touch_pos_dashboard_layouts_updated_at
before update on public.pos_dashboard_layouts
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_pos_receipt_configs_updated_at on public.pos_receipt_configs;
create trigger touch_pos_receipt_configs_updated_at
before update on public.pos_receipt_configs
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_pos_sale_metadata_updated_at on public.pos_sale_metadata;
create trigger touch_pos_sale_metadata_updated_at
before update on public.pos_sale_metadata
for each row
execute function public.touch_updated_at();

drop policy if exists tenant_members_can_select_pos_terminals on public.pos_terminals;
create policy tenant_members_can_select_pos_terminals
on public.pos_terminals
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_members_can_select_pos_terminal_device_configs on public.pos_terminal_device_configs;
create policy tenant_members_can_select_pos_terminal_device_configs
on public.pos_terminal_device_configs
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_members_can_select_pos_register_sessions on public.pos_register_sessions;
create policy tenant_members_can_select_pos_register_sessions
on public.pos_register_sessions
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_members_can_select_pos_cash_movements on public.pos_cash_movements;
create policy tenant_members_can_select_pos_cash_movements
on public.pos_cash_movements
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_members_can_select_pos_dashboard_layouts on public.pos_dashboard_layouts;
create policy tenant_members_can_select_pos_dashboard_layouts
on public.pos_dashboard_layouts
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_members_can_select_pos_receipt_configs on public.pos_receipt_configs;
create policy tenant_members_can_select_pos_receipt_configs
on public.pos_receipt_configs
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_members_can_select_pos_sale_metadata on public.pos_sale_metadata;
create policy tenant_members_can_select_pos_sale_metadata
on public.pos_sale_metadata
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_manager_can_manage_pos_terminals on public.pos_terminals;
create policy tenant_manager_can_manage_pos_terminals
on public.pos_terminals
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

drop policy if exists tenant_manager_can_manage_pos_terminal_device_configs on public.pos_terminal_device_configs;
create policy tenant_manager_can_manage_pos_terminal_device_configs
on public.pos_terminal_device_configs
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

drop policy if exists tenant_manager_can_manage_pos_register_sessions on public.pos_register_sessions;
create policy tenant_manager_can_manage_pos_register_sessions
on public.pos_register_sessions
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]));

drop policy if exists tenant_manager_can_manage_pos_cash_movements on public.pos_cash_movements;
create policy tenant_manager_can_manage_pos_cash_movements
on public.pos_cash_movements
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

drop policy if exists tenant_manager_can_manage_pos_dashboard_layouts on public.pos_dashboard_layouts;
create policy tenant_manager_can_manage_pos_dashboard_layouts
on public.pos_dashboard_layouts
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

drop policy if exists tenant_manager_can_manage_pos_receipt_configs on public.pos_receipt_configs;
create policy tenant_manager_can_manage_pos_receipt_configs
on public.pos_receipt_configs
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

drop policy if exists tenant_manager_can_manage_pos_sale_metadata on public.pos_sale_metadata;
create policy tenant_manager_can_manage_pos_sale_metadata
on public.pos_sale_metadata
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

create index if not exists pos_terminals_tenant_id_idx
  on public.pos_terminals (tenant_id);

create index if not exists pos_terminals_branch_id_idx
  on public.pos_terminals (branch_id);

create index if not exists pos_terminal_device_configs_terminal_id_idx
  on public.pos_terminal_device_configs (terminal_id);

create index if not exists pos_register_sessions_tenant_id_idx
  on public.pos_register_sessions (tenant_id);

create index if not exists pos_cash_movements_tenant_id_idx
  on public.pos_cash_movements (tenant_id);

create index if not exists pos_cash_movements_session_id_idx
  on public.pos_cash_movements (register_session_id);

create index if not exists pos_dashboard_layouts_tenant_scope_idx
  on public.pos_dashboard_layouts (tenant_id, branch_id, terminal_id);

create index if not exists pos_receipt_configs_tenant_scope_idx
  on public.pos_receipt_configs (tenant_id, branch_id, terminal_id);

create index if not exists pos_sale_metadata_tenant_id_idx
  on public.pos_sale_metadata (tenant_id);

create or replace function public.open_pos_register_session(
  p_tenant_id uuid,
  p_terminal_id uuid,
  p_actor_id uuid,
  p_opening_cash_amount numeric,
  p_note text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_terminal record;
  v_session_id uuid;
begin
  if not public.has_any_tenant_role(p_tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]) then
    raise exception 'Forbidden';
  end if;

  select *
  into v_terminal
  from public.pos_terminals
  where id = p_terminal_id
    and tenant_id = p_tenant_id
    and is_active = true
  for update;

  if v_terminal.id is null then
    raise exception 'Terminal not found.';
  end if;

  if exists (
    select 1
    from public.pos_register_sessions
    where terminal_id = p_terminal_id
      and status = 'open'
  ) then
    raise exception 'Register session already open.';
  end if;

  insert into public.pos_register_sessions (
    tenant_id,
    branch_id,
    terminal_id,
    opened_by,
    opening_cash_amount,
    status,
    notes
  )
  values (
    p_tenant_id,
    v_terminal.branch_id,
    p_terminal_id,
    p_actor_id,
    coalesce(p_opening_cash_amount, 0),
    'open',
    p_note
  )
  returning id into v_session_id;

  insert into public.pos_cash_movements (
    tenant_id,
    branch_id,
    terminal_id,
    register_session_id,
    movement_type,
    amount,
    currency_code,
    performed_by,
    reason
  )
  values (
    p_tenant_id,
    v_terminal.branch_id,
    p_terminal_id,
    v_session_id,
    'opening_float',
    coalesce(p_opening_cash_amount, 0),
    'CHF',
    p_actor_id,
    p_note
  );

  insert into public.activity_log (tenant_id, entity_type, entity_id, action_type, actor_id, metadata)
  values (
    p_tenant_id,
    'pos_register_session',
    v_session_id,
    'register_opened',
    p_actor_id,
    jsonb_build_object(
      'terminal_id', p_terminal_id,
      'opening_cash_amount', coalesce(p_opening_cash_amount, 0)
    )
  );

  return v_session_id;
end;
$$;

create or replace function public.close_pos_register_session(
  p_tenant_id uuid,
  p_session_id uuid,
  p_actor_id uuid,
  p_counted_cash_amount numeric,
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session record;
  v_expected numeric;
  v_variance numeric;
begin
  if not public.has_any_tenant_role(p_tenant_id, array['owner', 'admin', 'manager']::public.app_role[]) then
    raise exception 'Forbidden';
  end if;

  select *
  into v_session
  from public.pos_register_sessions
  where id = p_session_id
    and tenant_id = p_tenant_id
  for update;

  if v_session.id is null or v_session.status <> 'open' then
    raise exception 'Open session not found.';
  end if;

  select coalesce(sum(
    case movement_type
      when 'opening_float' then amount
      when 'cash_sale' then amount
      when 'manual_in' then amount
      when 'manual_out' then -amount
      when 'cash_refund' then -amount
      else 0
    end
  ), 0)
  into v_expected
  from public.pos_cash_movements
  where register_session_id = p_session_id;

  v_variance := coalesce(p_counted_cash_amount, 0) - coalesce(v_expected, 0);

  update public.pos_register_sessions
  set status = 'closed',
      closed_by = p_actor_id,
      closed_at = timezone('utc', now()),
      expected_cash_amount = v_expected,
      counted_cash_amount = p_counted_cash_amount,
      variance_amount = v_variance,
      notes = coalesce(p_note, notes),
      updated_at = timezone('utc', now())
  where id = p_session_id;

  insert into public.pos_cash_movements (
    tenant_id,
    branch_id,
    terminal_id,
    register_session_id,
    movement_type,
    amount,
    currency_code,
    performed_by,
    reason
  )
  values (
    v_session.tenant_id,
    v_session.branch_id,
    v_session.terminal_id,
    p_session_id,
    'closing_count',
    p_counted_cash_amount,
    'CHF',
    p_actor_id,
    p_note
  );

  insert into public.activity_log (tenant_id, entity_type, entity_id, action_type, actor_id, metadata)
  values (
    p_tenant_id,
    'pos_register_session',
    p_session_id,
    'register_closed',
    p_actor_id,
    jsonb_build_object(
      'expected_cash_amount', v_expected,
      'counted_cash_amount', p_counted_cash_amount,
      'variance_amount', v_variance
    )
  );

  return jsonb_build_object(
    'session_id', p_session_id,
    'expected_cash_amount', v_expected,
    'counted_cash_amount', p_counted_cash_amount,
    'variance_amount', v_variance
  );
end;
$$;

create or replace function public.log_pos_cash_drawer_open(
  p_tenant_id uuid,
  p_terminal_id uuid,
  p_register_session_id uuid,
  p_actor_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_any_tenant_role(p_tenant_id, array['owner', 'admin', 'manager']::public.app_role[]) then
    raise exception 'Forbidden';
  end if;

  insert into public.activity_log (tenant_id, entity_type, entity_id, action_type, actor_id, metadata)
  values (
    p_tenant_id,
    'pos_terminal',
    p_terminal_id,
    'cash_drawer_opened',
    p_actor_id,
    jsonb_build_object(
      'register_session_id', p_register_session_id,
      'reason', p_reason
    )
  );
end;
$$;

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

create or replace function public.complete_pos_sale(
  p_tenant_id uuid,
  p_terminal_id uuid,
  p_register_session_id uuid,
  p_actor_id uuid,
  p_customer_id uuid,
  p_locale_code text,
  p_note text,
  p_lines jsonb,
  p_payments jsonb,
  p_totals jsonb,
  p_receipt_snapshot jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_terminal record;
  v_session record;
  v_customer_id uuid;
  v_sequence_number bigint;
  v_prefix text;
  v_document_number text;
  v_invoice_id uuid;
  v_line jsonb;
  v_line_id uuid;
  v_payment jsonb;
  v_payment_id uuid;
  v_receipt_snapshot jsonb;
begin
  if not public.has_any_tenant_role(p_tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]) then
    raise exception 'Forbidden';
  end if;

  if p_lines is null or jsonb_array_length(p_lines) = 0 then
    raise exception 'Sale lines are required.';
  end if;

  if p_payments is null or jsonb_array_length(p_payments) = 0 then
    raise exception 'Sale payments are required.';
  end if;

  select *
  into v_terminal
  from public.pos_terminals
  where id = p_terminal_id
    and tenant_id = p_tenant_id
    and is_active = true
  for update;

  if v_terminal.id is null then
    raise exception 'Terminal not found.';
  end if;

  if v_terminal.require_open_session then
    select *
    into v_session
    from public.pos_register_sessions
    where id = p_register_session_id
      and tenant_id = p_tenant_id
      and terminal_id = p_terminal_id
      and status = 'open'
    for update;

    if v_session.id is null then
      raise exception 'Open register session required.';
    end if;
  else
    select *
    into v_session
    from public.pos_register_sessions
    where id = p_register_session_id
      and tenant_id = p_tenant_id
      and terminal_id = p_terminal_id
    for update;
  end if;

  if p_customer_id is not null then
    v_customer_id := p_customer_id;
  else
    select id
    into v_customer_id
    from public.customers
    where tenant_id = p_tenant_id
      and is_active = true
    order by created_at asc
    limit 1;
  end if;

  if v_customer_id is null then
    raise exception 'Customer required for POS sale on current schema.';
  end if;

  insert into public.document_sequences (tenant_id, sequence_key, prefix, next_number)
  values (p_tenant_id, 'pos_receipt', 'POS', 1)
  on conflict (tenant_id, sequence_key) do nothing;

  update public.document_sequences
  set next_number = next_number + 1,
      updated_at = timezone('utc', now())
  where tenant_id = p_tenant_id
    and sequence_key = 'pos_receipt'
  returning next_number - 1, prefix into v_sequence_number, v_prefix;

  if v_sequence_number is null then
    raise exception 'POS document sequence allocation failed.';
  end if;

  v_document_number := v_prefix || '-' || lpad(v_sequence_number::text, 6, '0');

  v_receipt_snapshot := coalesce(p_receipt_snapshot, '{}'::jsonb)
    || jsonb_build_object(
      'tenant_id', p_tenant_id,
      'branch_id', v_terminal.branch_id,
      'terminal_id', p_terminal_id,
      'document_number', v_document_number,
      'issued_at', timezone('utc', now()),
      'lines', p_lines,
      'totals', p_totals,
      'note', p_note
    );

  insert into public.invoices (
    tenant_id,
    branch_id,
    customer_id,
    payment_terms_id,
    status,
    sales_channel,
    source_pos_terminal_id,
    document_number,
    issue_date,
    due_date,
    document_locale,
    locale_code,
    reference_number,
    customer_note,
    internal_note,
    currency_code,
    subtotal_amount,
    line_discount_amount_total,
    invoice_discount_amount,
    discount_amount,
    tax_amount,
    fee_amount,
    total_amount,
    paid_amount,
    balance_amount,
    issued_at,
    issued_by,
    snapshot_data
  )
  values (
    p_tenant_id,
    v_terminal.branch_id,
    v_customer_id,
    null,
    'paid',
    'pos',
    p_terminal_id,
    v_document_number,
    timezone('utc', now())::date,
    timezone('utc', now())::date,
    p_locale_code,
    p_locale_code,
    null,
    null,
    p_note,
    'CHF',
    coalesce((p_totals->>'subtotal')::numeric, 0),
    coalesce((p_totals->>'discount')::numeric, 0),
    0,
    coalesce((p_totals->>'discount')::numeric, 0),
    coalesce((p_totals->>'tax')::numeric, 0),
    0,
    coalesce((p_totals->>'total')::numeric, 0),
    coalesce((p_totals->>'paid')::numeric, 0),
    0,
    timezone('utc', now()),
    p_actor_id,
    v_receipt_snapshot
  )
  returning id into v_invoice_id;

  for v_line in
    select * from jsonb_array_elements(p_lines)
  loop
    insert into public.invoice_lines (
      tenant_id,
      invoice_id,
      sort_order,
      line_no,
      line_type,
      item_id,
      description,
      quantity,
      unit_snapshot,
      unit_price,
      discount_type,
      discount_value,
      tax_profile_id,
      tax_rate,
      line_subtotal,
      line_discount_amount,
      line_tax_amount,
      line_total,
      source_inventory_location_id,
      metadata,
      line_snapshot
    )
    values (
      p_tenant_id,
      v_invoice_id,
      coalesce((v_line->>'sort_order')::integer, 0),
      coalesce((v_line->>'sort_order')::integer, 0) + 1,
      'item',
      (v_line->>'item_id')::uuid,
      v_line->>'description',
      coalesce((v_line->>'quantity')::numeric, 0),
      v_line->>'unit_snapshot',
      coalesce((v_line->>'unit_price')::numeric, 0),
      coalesce(v_line->>'discount_type', 'fixed'),
      coalesce((v_line->>'discount_value')::numeric, 0),
      nullif(v_line->>'tax_profile_id', '')::uuid,
      coalesce((v_line->>'tax_rate')::numeric, 0),
      coalesce((v_line->>'line_subtotal')::numeric, 0),
      coalesce((v_line->>'line_discount_amount')::numeric, 0),
      coalesce((v_line->>'line_tax_amount')::numeric, 0),
      coalesce((v_line->>'line_total')::numeric, 0),
      nullif(v_line->>'source_inventory_location_id', '')::uuid,
      coalesce(v_line->'metadata', '{}'::jsonb),
      v_line
    )
    returning id into v_line_id;

    if coalesce((v_line->'metadata'->>'track_inventory')::boolean, false) then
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
        source_document_line_id,
        metadata,
        created_by
      )
      values (
        p_tenant_id,
        v_terminal.branch_id,
        nullif(v_line->>'source_inventory_location_id', '')::uuid,
        (v_line->>'item_id')::uuid,
        'pos_sale',
        'pos',
        -abs(coalesce((v_line->>'quantity')::numeric, 0)),
        v_line->>'unit_snapshot',
        'pos_receipt',
        v_invoice_id,
        v_line_id,
        jsonb_build_object(
          'document_number', v_document_number,
          'description', v_line->>'description'
        ),
        p_actor_id
      );
    end if;
  end loop;

  for v_payment in
    select * from jsonb_array_elements(p_payments)
  loop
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
      p_tenant_id,
      v_invoice_id,
      timezone('utc', now())::date,
      v_payment->>'payment_method',
      coalesce((v_payment->>'amount')::numeric, 0),
      v_payment->>'reference',
      p_note,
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
      p_tenant_id,
      v_payment_id,
      v_invoice_id,
      coalesce((v_payment->>'amount')::numeric, 0),
      'CHF',
      p_actor_id
    );

    if v_session.id is not null and v_payment->>'payment_method' = 'cash' then
      insert into public.pos_cash_movements (
        tenant_id,
        branch_id,
        terminal_id,
        register_session_id,
        movement_type,
        amount,
        currency_code,
        performed_by,
        reason,
        source_document_id
      )
      values (
        p_tenant_id,
        v_terminal.branch_id,
        p_terminal_id,
        v_session.id,
        'cash_sale',
        coalesce((v_payment->>'amount')::numeric, 0),
        'CHF',
        p_actor_id,
        'POS sale',
        v_invoice_id
      );
    end if;
  end loop;

  insert into public.invoice_status_history (tenant_id, invoice_id, status, note, created_by)
  values (p_tenant_id, v_invoice_id, 'paid', 'POS sale completed', p_actor_id);

  insert into public.pos_sale_metadata (
    tenant_id,
    sales_document_id,
    terminal_id,
    register_session_id,
    cashier_user_id,
    receipt_printed_at,
    receipt_reprint_count,
    payload
  )
  values (
    p_tenant_id,
    v_invoice_id,
    p_terminal_id,
    v_session.id,
    p_actor_id,
    timezone('utc', now()),
    0,
    v_receipt_snapshot
  );

  insert into public.activity_log (tenant_id, entity_type, entity_id, action_type, actor_id, metadata)
  values (
    p_tenant_id,
    'invoice',
    v_invoice_id,
    'pos_sale_completed',
    p_actor_id,
    jsonb_build_object(
      'document_number', v_document_number,
      'terminal_id', p_terminal_id,
      'register_session_id', v_session.id,
      'sales_channel', 'pos',
      'total_amount', coalesce((p_totals->>'total')::numeric, 0)
    )
  );

  return v_invoice_id;
end;
$$;
