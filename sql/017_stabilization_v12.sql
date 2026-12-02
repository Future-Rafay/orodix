alter table public.tenants
  add column if not exists legal_name text null,
  add column if not exists tax_number text null,
  add column if not exists registration_number text null,
  add column if not exists email text null,
  add column if not exists phone text null,
  add column if not exists website text null,
  add column if not exists default_currency text not null default 'CHF',
  add column if not exists timezone text not null default 'Europe/Zurich',
  add column if not exists address_line1 text null,
  add column if not exists address_line2 text null,
  add column if not exists city text null,
  add column if not exists postal_code text null,
  add column if not exists country text null,
  add column if not exists invoice_terms_default text null,
  add column if not exists default_payment_terms_id uuid null references public.payment_terms (id) on delete set null,
  add column if not exists payment_instructions text null,
  add column if not exists logo_path text null,
  add column if not exists updated_at timestamptz not null default timezone('utc', now());

alter table public.tax_profiles
  add column if not exists code text not null default '',
  add column if not exists mode text not null default 'exclusive' check (mode in ('exclusive', 'inclusive')),
  add column if not exists is_default boolean not null default false,
  add column if not exists updated_at timestamptz not null default timezone('utc', now());

alter table public.payment_terms
  add column if not exists description text null,
  add column if not exists is_default boolean not null default false,
  add column if not exists updated_at timestamptz not null default timezone('utc', now());

alter table public.customer_groups
  add column if not exists default_discount_percent numeric(8,2) not null default 0,
  add column if not exists updated_at timestamptz not null default timezone('utc', now());

alter table public.customer_item_prices
  add column if not exists discount_percent numeric(8,2) null;

alter table public.customer_group_item_prices
  add column if not exists discount_percent numeric(8,2) null;

alter table public.catalog_categories
  add column if not exists code text not null default '',
  add column if not exists updated_at timestamptz not null default timezone('utc', now());

alter table public.catalog_items
  alter column subcategory_id drop not null;

update public.tax_profiles
set code = coalesce(nullif(code, ''), 'tax-' || substr(id::text, 1, 8)),
    updated_at = coalesce(updated_at, timezone('utc', now()));

update public.payment_terms
set updated_at = coalesce(updated_at, timezone('utc', now()));

update public.customer_groups
set updated_at = coalesce(updated_at, timezone('utc', now()));

update public.catalog_categories
set code = coalesce(nullif(code, ''), 'cat-' || substr(id::text, 1, 8)),
    updated_at = coalesce(updated_at, timezone('utc', now()));

with ranked_tax_profiles as (
  select id,
         row_number() over (partition by tenant_id order by created_at asc, id asc) as tenant_rank
  from public.tax_profiles
)
update public.tax_profiles tax_profiles
set is_default = true
from ranked_tax_profiles
where ranked_tax_profiles.id = tax_profiles.id
  and ranked_tax_profiles.tenant_rank = 1
  and not exists (
    select 1
    from public.tax_profiles existing_default
    where existing_default.tenant_id = tax_profiles.tenant_id
      and existing_default.is_default = true
      and existing_default.id <> tax_profiles.id
  );

with ranked_payment_terms as (
  select id,
         row_number() over (partition by tenant_id order by created_at asc, id asc) as tenant_rank
  from public.payment_terms
)
update public.payment_terms payment_terms
set is_default = true
from ranked_payment_terms
where ranked_payment_terms.id = payment_terms.id
  and ranked_payment_terms.tenant_rank = 1
  and not exists (
    select 1
    from public.payment_terms existing_default
    where existing_default.tenant_id = payment_terms.tenant_id
      and existing_default.is_default = true
      and existing_default.id <> payment_terms.id
  );

drop trigger if exists touch_tenants_updated_at on public.tenants;
create trigger touch_tenants_updated_at
before update on public.tenants
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_tax_profiles_updated_at on public.tax_profiles;
create trigger touch_tax_profiles_updated_at
before update on public.tax_profiles
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_payment_terms_updated_at on public.payment_terms;
create trigger touch_payment_terms_updated_at
before update on public.payment_terms
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_customer_groups_updated_at on public.customer_groups;
create trigger touch_customer_groups_updated_at
before update on public.customer_groups
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_catalog_categories_updated_at on public.catalog_categories;
create trigger touch_catalog_categories_updated_at
before update on public.catalog_categories
for each row
execute function public.touch_updated_at();

create unique index if not exists tax_profiles_tenant_code_idx
  on public.tax_profiles (tenant_id, code);

create unique index if not exists tax_profiles_one_default_per_tenant_idx
  on public.tax_profiles (tenant_id)
  where is_default = true;

create unique index if not exists payment_terms_one_default_per_tenant_idx
  on public.payment_terms (tenant_id)
  where is_default = true;

create unique index if not exists catalog_categories_tenant_code_idx
  on public.catalog_categories (tenant_id, code);

drop policy if exists tenant_manager_can_insert_catalog_items on public.catalog_items;
create policy tenant_manager_can_insert_catalog_items
on public.catalog_items
for insert
to authenticated
with check (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and exists (
    select 1
    from public.catalog_categories category_row
    where category_row.id = catalog_items.category_id
      and category_row.tenant_id = catalog_items.tenant_id
  )
  and (
    subcategory_id is null
    or exists (
      select 1
      from public.catalog_categories subcategory_row
      where subcategory_row.id = catalog_items.subcategory_id
        and subcategory_row.tenant_id = catalog_items.tenant_id
    )
  )
  and exists (
    select 1
    from public.tax_profiles tax_row
    where tax_row.id = catalog_items.tax_profile_id
      and tax_row.tenant_id = catalog_items.tenant_id
  )
);

drop policy if exists tenant_manager_can_update_catalog_items on public.catalog_items;
create policy tenant_manager_can_update_catalog_items
on public.catalog_items
for update
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and exists (
    select 1
    from public.catalog_categories category_row
    where category_row.id = catalog_items.category_id
      and category_row.tenant_id = catalog_items.tenant_id
  )
  and (
    subcategory_id is null
    or exists (
      select 1
      from public.catalog_categories subcategory_row
      where subcategory_row.id = catalog_items.subcategory_id
        and subcategory_row.tenant_id = catalog_items.tenant_id
    )
  )
  and exists (
    select 1
    from public.tax_profiles tax_row
    where tax_row.id = catalog_items.tax_profile_id
      and tax_row.tenant_id = catalog_items.tenant_id
  )
);
