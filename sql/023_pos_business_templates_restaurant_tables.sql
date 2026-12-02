create table if not exists public.restaurant_halls (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete cascade,
  name text not null,
  code text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, code)
);

create table if not exists public.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  hall_id uuid not null references public.restaurant_halls(id) on delete cascade,
  table_number text not null,
  display_name text,
  seats integer,
  x_position numeric,
  y_position numeric,
  shape text not null default 'rectangle' check (shape in ('rectangle', 'round')),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, hall_id, table_number)
);

alter table public.restaurant_halls enable row level security;
alter table public.restaurant_tables enable row level security;

drop policy if exists tenant_members_can_select_restaurant_halls on public.restaurant_halls;
create policy tenant_members_can_select_restaurant_halls
on public.restaurant_halls
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_managers_can_manage_restaurant_halls on public.restaurant_halls;
create policy tenant_managers_can_manage_restaurant_halls
on public.restaurant_halls
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

drop policy if exists tenant_members_can_select_restaurant_tables on public.restaurant_tables;
create policy tenant_members_can_select_restaurant_tables
on public.restaurant_tables
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_managers_can_manage_restaurant_tables on public.restaurant_tables;
create policy tenant_managers_can_manage_restaurant_tables
on public.restaurant_tables
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

create index if not exists restaurant_halls_tenant_branch_idx
  on public.restaurant_halls (tenant_id, branch_id, sort_order);

create index if not exists restaurant_tables_tenant_hall_idx
  on public.restaurant_tables (tenant_id, hall_id);
