alter table public.pos_dashboard_layouts
  add column if not exists status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),
  add column if not exists version integer not null default 1,
  add column if not exists published_version integer,
  add column if not exists scope_type text not null default 'tenant'
    check (scope_type in ('tenant', 'branch', 'terminal')),
  add column if not exists published_at timestamptz,
  add column if not exists published_by uuid references auth.users(id) on delete set null;

update public.pos_dashboard_layouts
set scope_type = case
  when terminal_id is not null then 'terminal'
  when branch_id is not null then 'branch'
  else 'tenant'
end
where scope_type is null
   or scope_type not in ('tenant', 'branch', 'terminal');

create table if not exists public.pos_dashboard_layout_versions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  layout_id uuid not null references public.pos_dashboard_layouts(id) on delete cascade,
  version integer not null,
  layout_schema jsonb not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (layout_id, version)
);

alter table public.pos_dashboard_layout_versions enable row level security;

drop policy if exists tenant_members_can_select_pos_dashboard_layout_versions on public.pos_dashboard_layout_versions;
create policy tenant_members_can_select_pos_dashboard_layout_versions
on public.pos_dashboard_layout_versions
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_admins_can_manage_pos_dashboard_layout_versions on public.pos_dashboard_layout_versions;
create policy tenant_admins_can_manage_pos_dashboard_layout_versions
on public.pos_dashboard_layout_versions
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

create index if not exists pos_dashboard_layouts_status_scope_idx
  on public.pos_dashboard_layouts (tenant_id, status, scope_type, branch_id, terminal_id, updated_at desc);

create index if not exists pos_dashboard_layout_versions_tenant_layout_idx
  on public.pos_dashboard_layout_versions (tenant_id, layout_id, version desc);
