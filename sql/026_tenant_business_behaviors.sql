create table if not exists public.tenant_business_behaviors (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  behavior_key text not null,
  is_enabled boolean not null default true,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, behavior_key)
);

create index if not exists idx_tenant_business_behaviors_tenant_enabled
  on public.tenant_business_behaviors (tenant_id, is_enabled);

alter table public.tenant_business_behaviors enable row level security;

create policy tenant_members_can_select_business_behaviors
  on public.tenant_business_behaviors
  for select
  to authenticated
  using (public.is_tenant_member(tenant_id));

create policy tenant_managers_can_manage_business_behaviors
  on public.tenant_business_behaviors
  for all
  to authenticated
  using (
    public.has_any_tenant_role(
      tenant_id,
      array['owner','admin','manager']::public.app_role[]
    )
  )
  with check (
    public.has_any_tenant_role(
      tenant_id,
      array['owner','admin','manager']::public.app_role[]
    )
  );
