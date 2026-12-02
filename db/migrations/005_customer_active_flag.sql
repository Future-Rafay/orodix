alter table public.customers
  add column if not exists is_active boolean not null default true;

create index if not exists customers_tenant_id_is_active_idx
  on public.customers (tenant_id, is_active);
