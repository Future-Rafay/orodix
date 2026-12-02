create table if not exists public.pos_held_sales (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  terminal_id uuid not null references public.pos_terminals(id) on delete cascade,
  register_session_id uuid references public.pos_register_sessions(id) on delete set null,
  held_by uuid references auth.users(id) on delete set null,
  customer_id uuid references public.customers(id) on delete set null,
  note text,
  cart_payload jsonb not null,
  status text not null default 'held' check (status in ('held', 'resumed', 'canceled', 'expired')),
  held_at timestamptz not null default timezone('utc', now()),
  resumed_at timestamptz,
  canceled_at timestamptz
);

create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  return_id uuid references public.returns(id) on delete set null,
  source_sales_document_id uuid not null references public.invoices(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  terminal_id uuid references public.pos_terminals(id) on delete set null,
  register_session_id uuid references public.pos_register_sessions(id) on delete set null,
  refund_method text not null check (refund_method in ('cash', 'card_manual', 'store_credit', 'exchange', 'no_refund')),
  amount numeric(14,2) not null,
  reason text,
  processed_by uuid references auth.users(id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.pos_held_sales enable row level security;
alter table public.refunds enable row level security;

create index if not exists pos_held_sales_tenant_status_idx
  on public.pos_held_sales (tenant_id, status, held_at desc);
create index if not exists pos_held_sales_session_idx
  on public.pos_held_sales (register_session_id, status);
create index if not exists refunds_tenant_created_idx
  on public.refunds (tenant_id, created_at desc);
create index if not exists refunds_source_document_idx
  on public.refunds (source_sales_document_id);

drop policy if exists tenant_members_can_select_pos_held_sales on public.pos_held_sales;
create policy tenant_members_can_select_pos_held_sales
on public.pos_held_sales
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_staff_can_manage_pos_held_sales on public.pos_held_sales;
create policy tenant_staff_can_manage_pos_held_sales
on public.pos_held_sales
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]));

drop policy if exists tenant_members_can_select_refunds on public.refunds;
create policy tenant_members_can_select_refunds
on public.refunds
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_staff_can_manage_refunds on public.refunds;
create policy tenant_staff_can_manage_refunds
on public.refunds
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]));
