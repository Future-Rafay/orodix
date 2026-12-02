create table if not exists public.inventory_locations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  branch_id uuid not null references public.branches (id) on delete cascade,
  code text not null,
  name text not null,
  description text null,
  is_active boolean not null default true,
  is_default boolean not null default false,
  created_by uuid null references auth.users (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (branch_id, code)
);

alter table public.inventory_locations enable row level security;

drop policy if exists tenant_members_can_select_inventory_locations on public.inventory_locations;
create policy tenant_members_can_select_inventory_locations
on public.inventory_locations
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_manager_can_insert_inventory_locations on public.inventory_locations;
create policy tenant_manager_can_insert_inventory_locations
on public.inventory_locations
for insert
to authenticated
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

drop policy if exists tenant_manager_can_update_inventory_locations on public.inventory_locations;
create policy tenant_manager_can_update_inventory_locations
on public.inventory_locations
for update
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

drop policy if exists tenant_owner_admin_can_delete_inventory_locations on public.inventory_locations;
create policy tenant_owner_admin_can_delete_inventory_locations
on public.inventory_locations
for delete
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

drop trigger if exists touch_inventory_locations_updated_at on public.inventory_locations;
create trigger touch_inventory_locations_updated_at
before update on public.inventory_locations
for each row
execute function public.touch_updated_at();

create index if not exists inventory_locations_tenant_id_idx
  on public.inventory_locations (tenant_id);

create index if not exists inventory_locations_branch_id_idx
  on public.inventory_locations (branch_id);

create unique index if not exists inventory_locations_default_per_branch_idx
  on public.inventory_locations (branch_id)
  where is_default = true;

insert into public.inventory_locations (tenant_id, branch_id, code, name, is_default, created_by)
select b.tenant_id, b.id, 'MAIN', 'Main Location', true, b.created_by
from public.branches b
where not exists (
  select 1
  from public.inventory_locations location
  where location.branch_id = b.id
);

alter table public.inventory_movements
  add column if not exists location_id uuid null references public.inventory_locations (id) on delete set null;

create index if not exists inventory_movements_location_id_idx
  on public.inventory_movements (location_id);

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
        coalesce((movement->>'location_id')::uuid, v_default_location_id),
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

create or replace function public.post_inventory_adjustment(
  p_tenant_id uuid,
  p_branch_id uuid,
  p_location_id uuid,
  p_item_id uuid,
  p_actor_id uuid,
  p_quantity_delta numeric,
  p_unit_snapshot text,
  p_reason text,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_branch record;
  v_location record;
  v_item record;
  v_movement_id uuid;
begin
  if not public.has_any_tenant_role(p_tenant_id, array['owner', 'admin', 'manager']::public.app_role[]) then
    raise exception 'Forbidden';
  end if;

  if coalesce(p_quantity_delta, 0) = 0 then
    raise exception 'Adjustment quantity must not be zero.';
  end if;

  select *
  into v_branch
  from public.branches
  where id = p_branch_id
    and tenant_id = p_tenant_id;

  if v_branch.id is null then
    raise exception 'Branch not found.';
  end if;

  if p_location_id is not null then
    select *
    into v_location
    from public.inventory_locations
    where id = p_location_id
      and tenant_id = p_tenant_id
      and branch_id = p_branch_id;

    if v_location.id is null then
      raise exception 'Location not found.';
    end if;
  end if;

  select *
  into v_item
  from public.catalog_items
  where id = p_item_id
    and tenant_id = p_tenant_id
    and track_inventory = true;

  if v_item.id is null then
    raise exception 'Tracked item not found.';
  end if;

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
    p_tenant_id,
    p_branch_id,
    p_location_id,
    p_item_id,
    case when p_quantity_delta > 0 then 'adjustment_in' else 'adjustment_out' end,
    'manual_adjustment',
    p_quantity_delta,
    p_unit_snapshot,
    'inventory_adjustment',
    gen_random_uuid(),
    jsonb_build_object(
      'reason', p_reason,
      'notes', p_notes
    ),
    p_actor_id
  )
  returning id into v_movement_id;

  insert into public.activity_log (tenant_id, entity_type, entity_id, action_type, actor_id, metadata)
  values (
    p_tenant_id,
    'inventory_adjustment',
    v_movement_id,
    'inventory_adjustment_posted',
    p_actor_id,
    jsonb_build_object(
      'branch_id', p_branch_id,
      'location_id', p_location_id,
      'item_id', p_item_id,
      'quantity_delta', p_quantity_delta,
      'reason', p_reason
    )
  );

  return v_movement_id;
end;
$$;

create or replace function public.get_stock_on_hand(
  p_tenant_id uuid,
  p_branch_id uuid default null,
  p_search text default null
)
returns table (
  branch_id uuid,
  branch_name text,
  item_id uuid,
  sku text,
  item_name jsonb,
  unit_of_measure text,
  reorder_level numeric,
  location_id uuid,
  location_name text,
  quantity_on_hand numeric,
  last_movement_at timestamptz
)
language sql
security invoker
set search_path = public
as $$
  with movement_rows as (
    select
      movement.branch_id,
      branch.name as branch_name,
      movement.item_id,
      item.sku,
      item.name_translations as item_name,
      item.unit_of_measure,
      item.reorder_level,
      movement.location_id,
      location.name as location_name,
      movement.quantity_delta,
      movement.created_at
    from public.inventory_movements movement
    inner join public.catalog_items item
      on item.id = movement.item_id
    inner join public.branches branch
      on branch.id = movement.branch_id
    left join public.inventory_locations location
      on location.id = movement.location_id
    where movement.tenant_id = p_tenant_id
      and item.track_inventory = true
      and (p_branch_id is null or movement.branch_id = p_branch_id)
      and (
        p_search is null
        or item.sku ilike '%' || p_search || '%'
        or coalesce(item.name_translations->>'en', '') ilike '%' || p_search || '%'
        or coalesce(item.name_translations->>'de', '') ilike '%' || p_search || '%'
        or coalesce(item.name_translations->>'fr', '') ilike '%' || p_search || '%'
      )
  )
  select
    branch_id,
    branch_name,
    item_id,
    sku,
    item_name,
    unit_of_measure,
    reorder_level,
    location_id,
    coalesce(location_name, 'Unassigned') as location_name,
    coalesce(sum(quantity_delta), 0)::numeric as quantity_on_hand,
    max(created_at) as last_movement_at
  from movement_rows
  group by
    branch_id,
    branch_name,
    item_id,
    sku,
    item_name,
    unit_of_measure,
    reorder_level,
    location_id,
    location_name
  order by sku asc, branch_name asc, location_name asc;
$$;

create or replace function public.get_sales_report(
  p_tenant_id uuid,
  p_branch_id uuid default null,
  p_date_from date default null,
  p_date_to date default null
)
returns table (
  branch_id uuid,
  branch_name text,
  invoice_count bigint,
  paid_count bigint,
  overdue_count bigint,
  gross_total numeric,
  paid_total numeric,
  outstanding_total numeric
)
language sql
security invoker
set search_path = public
as $$
  select
    invoice.branch_id,
    branch.name as branch_name,
    count(*)::bigint as invoice_count,
    count(*) filter (where invoice.status = 'paid')::bigint as paid_count,
    count(*) filter (where invoice.status = 'overdue')::bigint as overdue_count,
    coalesce(sum(invoice.total_amount), 0)::numeric as gross_total,
    coalesce(sum(invoice.paid_amount), 0)::numeric as paid_total,
    coalesce(sum(invoice.balance_amount), 0)::numeric as outstanding_total
  from public.invoices invoice
  inner join public.branches branch
    on branch.id = invoice.branch_id
  where invoice.tenant_id = p_tenant_id
    and invoice.status <> 'draft'
    and (p_branch_id is null or invoice.branch_id = p_branch_id)
    and (p_date_from is null or invoice.issue_date >= p_date_from)
    and (p_date_to is null or invoice.issue_date <= p_date_to)
  group by invoice.branch_id, branch.name
  order by branch.name asc;
$$;

create or replace function public.get_receivables_report(
  p_tenant_id uuid,
  p_branch_id uuid default null,
  p_date_from date default null,
  p_date_to date default null
)
returns table (
  invoice_id uuid,
  branch_id uuid,
  branch_name text,
  document_number text,
  customer_name text,
  due_date date,
  status text,
  total_amount numeric,
  paid_amount numeric,
  balance_amount numeric,
  days_overdue integer
)
language sql
security invoker
set search_path = public
as $$
  select
    invoice.id as invoice_id,
    invoice.branch_id,
    branch.name as branch_name,
    coalesce(invoice.document_number, 'Draft') as document_number,
    customer.display_name as customer_name,
    invoice.due_date,
    invoice.status,
    invoice.total_amount,
    invoice.paid_amount,
    invoice.balance_amount,
    greatest((timezone('utc', now())::date - invoice.due_date), 0)::integer as days_overdue
  from public.invoices invoice
  inner join public.branches branch
    on branch.id = invoice.branch_id
  inner join public.customers customer
    on customer.id = invoice.customer_id
  where invoice.tenant_id = p_tenant_id
    and invoice.status <> 'draft'
    and coalesce(invoice.balance_amount, 0) > 0
    and (p_branch_id is null or invoice.branch_id = p_branch_id)
    and (p_date_from is null or invoice.issue_date >= p_date_from)
    and (p_date_to is null or invoice.issue_date <= p_date_to)
  order by invoice.due_date asc, customer.display_name asc;
$$;

create or replace function public.get_tax_report(
  p_tenant_id uuid,
  p_branch_id uuid default null,
  p_date_from date default null,
  p_date_to date default null
)
returns table (
  tax_profile_id uuid,
  tax_profile_name text,
  tax_rate numeric,
  taxable_base numeric,
  tax_amount numeric,
  invoice_count bigint
)
language sql
security invoker
set search_path = public
as $$
  select
    line.tax_profile_id,
    tax.name as tax_profile_name,
    max(line.tax_rate)::numeric as tax_rate,
    coalesce(sum(line.line_subtotal - line.line_discount_amount), 0)::numeric as taxable_base,
    coalesce(sum(line.line_tax_amount), 0)::numeric as tax_amount,
    count(distinct line.invoice_id)::bigint as invoice_count
  from public.invoice_lines line
  inner join public.invoices invoice
    on invoice.id = line.invoice_id
  inner join public.tax_profiles tax
    on tax.id = line.tax_profile_id
  where invoice.tenant_id = p_tenant_id
    and invoice.status <> 'draft'
    and (p_branch_id is null or invoice.branch_id = p_branch_id)
    and (p_date_from is null or invoice.issue_date >= p_date_from)
    and (p_date_to is null or invoice.issue_date <= p_date_to)
  group by line.tax_profile_id, tax.name
  order by tax.name asc;
$$;
