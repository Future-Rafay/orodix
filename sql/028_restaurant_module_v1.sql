create table if not exists public.restaurant_orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  terminal_id uuid not null references public.pos_terminals(id) on delete cascade,
  register_session_id uuid references public.pos_register_sessions(id) on delete set null,
  table_id uuid references public.restaurant_tables(id) on delete set null,
  customer_id uuid references public.customers(id) on delete set null,
  service_mode text not null default 'dine_in' check (service_mode in ('dine_in', 'takeaway')),
  status text not null default 'open' check (status in ('open', 'billed', 'canceled')),
  order_note text,
  cart_payload jsonb not null default '{}'::jsonb,
  sales_document_id uuid references public.invoices(id) on delete set null,
  opened_by uuid references auth.users(id) on delete set null,
  opened_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.restaurant_kitchen_tickets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  restaurant_order_id uuid references public.restaurant_orders(id) on delete cascade,
  source_sales_document_id uuid references public.invoices(id) on delete set null,
  table_id uuid references public.restaurant_tables(id) on delete set null,
  status text not null default 'queued' check (status in ('queued', 'sent', 'canceled')),
  ticket_payload jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.restaurant_orders enable row level security;
alter table public.restaurant_kitchen_tickets enable row level security;

create index if not exists restaurant_orders_tenant_status_idx
  on public.restaurant_orders (tenant_id, status, opened_at desc);
create index if not exists restaurant_orders_table_open_idx
  on public.restaurant_orders (tenant_id, table_id, status);
create index if not exists restaurant_kitchen_tickets_order_idx
  on public.restaurant_kitchen_tickets (restaurant_order_id, status);
create index if not exists restaurant_kitchen_tickets_tenant_created_idx
  on public.restaurant_kitchen_tickets (tenant_id, created_at desc);

drop policy if exists tenant_members_can_select_restaurant_orders on public.restaurant_orders;
create policy tenant_members_can_select_restaurant_orders
on public.restaurant_orders
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_staff_can_manage_restaurant_orders on public.restaurant_orders;
create policy tenant_staff_can_manage_restaurant_orders
on public.restaurant_orders
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]));

drop policy if exists tenant_members_can_select_restaurant_kitchen_tickets on public.restaurant_kitchen_tickets;
create policy tenant_members_can_select_restaurant_kitchen_tickets
on public.restaurant_kitchen_tickets
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_staff_can_manage_restaurant_kitchen_tickets on public.restaurant_kitchen_tickets;
create policy tenant_staff_can_manage_restaurant_kitchen_tickets
on public.restaurant_kitchen_tickets
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]));
