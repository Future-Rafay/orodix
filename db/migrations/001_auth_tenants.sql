create extension if not exists pgcrypto;

create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  default_locale text not null default 'en' check (default_locale in ('en', 'de', 'fr')),
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.tenant_memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'manager', 'staff')),
  created_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, user_id)
);

create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  code text not null,
  name text not null,
  is_default boolean not null default false,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, code)
);

alter table public.tenants enable row level security;
alter table public.tenant_memberships enable row level security;
alter table public.branches enable row level security;

create or replace function public.is_tenant_member(p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.tenant_memberships tm
    where tm.tenant_id = p_tenant_id
      and tm.user_id = auth.uid()
  );
$$;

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
