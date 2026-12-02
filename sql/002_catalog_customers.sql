create table if not exists public.tax_profiles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  name text not null,
  rate_percent numeric(8,2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.payment_terms (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  name text not null,
  days_due integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.customer_groups (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.catalog_categories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  parent_id uuid null references public.catalog_categories (id) on delete cascade,
  level text not null check (level in ('category', 'subcategory')),
  name_translations jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  sku text not null,
  barcode text null,
  item_type text not null check (item_type in ('product', 'service', 'bundle')),
  name_translations jsonb not null default '{}'::jsonb,
  description_translations jsonb null,
  category_id uuid not null references public.catalog_categories (id) on delete restrict,
  subcategory_id uuid not null references public.catalog_categories (id) on delete restrict,
  unit_of_measure text not null,
  tax_profile_id uuid not null references public.tax_profiles (id) on delete restrict,
  base_price numeric(14,2) not null,
  cost_price numeric(14,2) null,
  track_inventory boolean not null default true,
  allow_negative_stock boolean not null default false,
  reorder_level numeric(14,2) null,
  is_active boolean not null default true,
  image_path text null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, sku)
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  customer_code text not null,
  display_name text not null,
  legal_name text null,
  email text not null,
  phone text not null,
  tax_number text null,
  customer_group_id uuid not null references public.customer_groups (id) on delete restrict,
  default_payment_terms_id uuid not null references public.payment_terms (id) on delete restrict,
  default_discount_percent numeric(8,2) not null default 0,
  reminder_fee_override numeric(14,2) null,
  reminders_disabled boolean not null default false,
  preferred_locale text not null check (preferred_locale in ('en', 'de', 'fr')),
  billing_address jsonb not null default '{}'::jsonb,
  shipping_address jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, customer_code)
);

create table if not exists public.customer_item_prices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  item_id uuid not null references public.catalog_items (id) on delete cascade,
  fixed_price numeric(14,2) not null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, customer_id, item_id)
);

create table if not exists public.customer_group_item_prices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  customer_group_id uuid not null references public.customer_groups (id) on delete cascade,
  item_id uuid not null references public.catalog_items (id) on delete cascade,
  fixed_price numeric(14,2) not null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, customer_group_id, item_id)
);

create table if not exists public.discount_rules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  scope text not null check (scope in ('customer', 'customer-group', 'global')),
  customer_id uuid null references public.customers (id) on delete cascade,
  customer_group_id uuid null references public.customer_groups (id) on delete cascade,
  item_id uuid null references public.catalog_items (id) on delete cascade,
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  value numeric(14,2) not null,
  priority integer not null default 100,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.tax_profiles enable row level security;
alter table public.payment_terms enable row level security;
alter table public.customer_groups enable row level security;
alter table public.catalog_categories enable row level security;
alter table public.catalog_items enable row level security;
alter table public.customers enable row level security;
alter table public.customer_item_prices enable row level security;
alter table public.customer_group_item_prices enable row level security;
alter table public.discount_rules enable row level security;

insert into storage.buckets (id, name, public)
values ('product-media', 'product-media', false)
on conflict (id) do nothing;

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
