alter table public.catalog_items
  add column if not exists allow_sales_invoice boolean not null default true,
  add column if not exists allow_sales_pos boolean not null default true,
  add column if not exists allow_sales_ecommerce boolean not null default true;

create table if not exists public.storefronts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  code text not null,
  name text not null,
  default_locale text not null default 'en' check (default_locale in ('en', 'de', 'fr')),
  active_locales jsonb not null default '["en","de","fr"]'::jsonb,
  currency_code text not null default 'CHF',
  is_active boolean not null default true,
  theme_config jsonb not null default '{}'::jsonb,
  checkout_config jsonb not null default '{}'::jsonb,
  seo_defaults jsonb not null default '{}'::jsonb,
  legal_config jsonb not null default '{}'::jsonb,
  stock_display_policy text not null default 'show_available_only'
    check (stock_display_policy in ('show_available_only', 'show_all', 'hide_numbers')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, code)
);

create table if not exists public.storefront_item_publications (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  storefront_id uuid not null references public.storefronts(id) on delete cascade,
  item_id uuid not null references public.catalog_items(id) on delete cascade,
  status text not null check (status in ('draft', 'published', 'unpublished', 'archived')),
  is_visible boolean not null default true,
  available_from timestamptz null,
  available_to timestamptz null,
  featured_rank integer null,
  storefront_category_slug text null,
  seo_slug text not null,
  sort_order integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (storefront_id, item_id),
  unique (storefront_id, seo_slug)
);

create table if not exists public.storefront_item_content_translations (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.storefront_item_publications(id) on delete cascade,
  locale text not null check (locale in ('en', 'de', 'fr')),
  title text null,
  short_description text null,
  long_description text null,
  seo_title text null,
  seo_description text null,
  slug text null,
  hero_image_path text null,
  badge_label text null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (publication_id, locale),
  unique (publication_id, locale, slug)
);

create table if not exists public.storefront_navigation_nodes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  storefront_id uuid not null references public.storefronts(id) on delete cascade,
  parent_id uuid null references public.storefront_navigation_nodes(id) on delete cascade,
  node_type text not null check (node_type in ('category', 'collection', 'custom_page', 'external_link', 'search_preset')),
  target_ref text null,
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.storefront_navigation_node_translations (
  id uuid primary key default gen_random_uuid(),
  node_id uuid not null references public.storefront_navigation_nodes(id) on delete cascade,
  locale text not null check (locale in ('en', 'de', 'fr')),
  label text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (node_id, locale)
);

create table if not exists public.product_groups (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  code text not null,
  name text not null,
  group_type text not null default 'manual',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, code)
);

create table if not exists public.product_group_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  product_group_id uuid not null references public.product_groups(id) on delete cascade,
  item_id uuid not null references public.catalog_items(id) on delete cascade,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  unique (product_group_id, item_id)
);

create table if not exists public.carts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  storefront_id uuid not null references public.storefronts(id) on delete cascade,
  session_key text null,
  customer_id uuid null references public.customers(id) on delete set null,
  locale_code text not null default 'en' check (locale_code in ('en', 'de', 'fr')),
  currency_code text not null default 'CHF',
  status text not null check (status in ('active', 'converted', 'abandoned', 'expired')),
  expires_at timestamptz null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.cart_lines (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  cart_id uuid not null references public.carts(id) on delete cascade,
  publication_id uuid not null references public.storefront_item_publications(id) on delete cascade,
  item_id uuid not null references public.catalog_items(id) on delete cascade,
  quantity numeric(14,3) not null,
  preview_unit_price numeric(14,2) null,
  preview_tax_amount numeric(14,2) null,
  preview_line_total numeric(14,2) null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (cart_id, publication_id)
);

create table if not exists public.checkout_sessions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  storefront_id uuid not null references public.storefronts(id) on delete cascade,
  cart_id uuid null references public.carts(id) on delete set null,
  status text not null check (status in ('initiated', 'submitted', 'completed', 'failed', 'expired')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.ecommerce_order_metadata (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  sales_document_id uuid not null unique references public.invoices(id) on delete cascade,
  storefront_id uuid not null references public.storefronts(id) on delete restrict,
  checkout_session_id uuid null references public.checkout_sessions(id) on delete set null,
  fulfillment_status text not null default 'unfulfilled',
  customer_email text null,
  shipping_payload jsonb null,
  billing_payload jsonb null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.ecommerce_payment_attempts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  storefront_id uuid not null references public.storefronts(id) on delete cascade,
  sales_document_id uuid null references public.invoices(id) on delete set null,
  provider text not null,
  provider_reference text null,
  status text not null check (status in ('initiated', 'authorized', 'captured', 'failed', 'canceled', 'refunded')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.storefronts enable row level security;
alter table public.storefront_item_publications enable row level security;
alter table public.storefront_item_content_translations enable row level security;
alter table public.storefront_navigation_nodes enable row level security;
alter table public.storefront_navigation_node_translations enable row level security;
alter table public.product_groups enable row level security;
alter table public.product_group_items enable row level security;
alter table public.carts enable row level security;
alter table public.cart_lines enable row level security;
alter table public.checkout_sessions enable row level security;
alter table public.ecommerce_order_metadata enable row level security;
alter table public.ecommerce_payment_attempts enable row level security;

drop trigger if exists touch_storefronts_updated_at on public.storefronts;
create trigger touch_storefronts_updated_at
before update on public.storefronts
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_storefront_item_publications_updated_at on public.storefront_item_publications;
create trigger touch_storefront_item_publications_updated_at
before update on public.storefront_item_publications
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_storefront_item_content_translations_updated_at on public.storefront_item_content_translations;
create trigger touch_storefront_item_content_translations_updated_at
before update on public.storefront_item_content_translations
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_storefront_navigation_nodes_updated_at on public.storefront_navigation_nodes;
create trigger touch_storefront_navigation_nodes_updated_at
before update on public.storefront_navigation_nodes
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_storefront_navigation_node_translations_updated_at on public.storefront_navigation_node_translations;
create trigger touch_storefront_navigation_node_translations_updated_at
before update on public.storefront_navigation_node_translations
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_product_groups_updated_at on public.product_groups;
create trigger touch_product_groups_updated_at
before update on public.product_groups
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_carts_updated_at on public.carts;
create trigger touch_carts_updated_at
before update on public.carts
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_cart_lines_updated_at on public.cart_lines;
create trigger touch_cart_lines_updated_at
before update on public.cart_lines
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_checkout_sessions_updated_at on public.checkout_sessions;
create trigger touch_checkout_sessions_updated_at
before update on public.checkout_sessions
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_ecommerce_order_metadata_updated_at on public.ecommerce_order_metadata;
create trigger touch_ecommerce_order_metadata_updated_at
before update on public.ecommerce_order_metadata
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_ecommerce_payment_attempts_updated_at on public.ecommerce_payment_attempts;
create trigger touch_ecommerce_payment_attempts_updated_at
before update on public.ecommerce_payment_attempts
for each row
execute function public.touch_updated_at();

drop policy if exists tenant_members_can_select_storefronts on public.storefronts;
create policy tenant_members_can_select_storefronts
on public.storefronts
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_managers_can_manage_storefronts on public.storefronts;
create policy tenant_managers_can_manage_storefronts
on public.storefronts
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

drop policy if exists tenant_members_can_select_storefront_item_publications on public.storefront_item_publications;
create policy tenant_members_can_select_storefront_item_publications
on public.storefront_item_publications
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_managers_can_manage_storefront_item_publications on public.storefront_item_publications;
create policy tenant_managers_can_manage_storefront_item_publications
on public.storefront_item_publications
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

drop policy if exists tenant_members_can_select_storefront_item_content_translations on public.storefront_item_content_translations;
create policy tenant_members_can_select_storefront_item_content_translations
on public.storefront_item_content_translations
for select
to authenticated
using (
  exists (
    select 1
    from public.storefront_item_publications publication
    where publication.id = storefront_item_content_translations.publication_id
      and public.is_tenant_member(publication.tenant_id)
  )
);

drop policy if exists tenant_managers_can_manage_storefront_item_content_translations on public.storefront_item_content_translations;
create policy tenant_managers_can_manage_storefront_item_content_translations
on public.storefront_item_content_translations
for all
to authenticated
using (
  exists (
    select 1
    from public.storefront_item_publications publication
    where publication.id = storefront_item_content_translations.publication_id
      and public.has_any_tenant_role(publication.tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  )
)
with check (
  exists (
    select 1
    from public.storefront_item_publications publication
    where publication.id = storefront_item_content_translations.publication_id
      and public.has_any_tenant_role(publication.tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  )
);

drop policy if exists tenant_members_can_select_storefront_navigation_nodes on public.storefront_navigation_nodes;
create policy tenant_members_can_select_storefront_navigation_nodes
on public.storefront_navigation_nodes
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_managers_can_manage_storefront_navigation_nodes on public.storefront_navigation_nodes;
create policy tenant_managers_can_manage_storefront_navigation_nodes
on public.storefront_navigation_nodes
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

drop policy if exists tenant_members_can_select_storefront_navigation_node_translations on public.storefront_navigation_node_translations;
create policy tenant_members_can_select_storefront_navigation_node_translations
on public.storefront_navigation_node_translations
for select
to authenticated
using (
  exists (
    select 1
    from public.storefront_navigation_nodes node
    where node.id = storefront_navigation_node_translations.node_id
      and public.is_tenant_member(node.tenant_id)
  )
);

drop policy if exists tenant_managers_can_manage_storefront_navigation_node_translations on public.storefront_navigation_node_translations;
create policy tenant_managers_can_manage_storefront_navigation_node_translations
on public.storefront_navigation_node_translations
for all
to authenticated
using (
  exists (
    select 1
    from public.storefront_navigation_nodes node
    where node.id = storefront_navigation_node_translations.node_id
      and public.has_any_tenant_role(node.tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  )
)
with check (
  exists (
    select 1
    from public.storefront_navigation_nodes node
    where node.id = storefront_navigation_node_translations.node_id
      and public.has_any_tenant_role(node.tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  )
);

drop policy if exists tenant_members_can_select_product_groups on public.product_groups;
create policy tenant_members_can_select_product_groups
on public.product_groups
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_managers_can_manage_product_groups on public.product_groups;
create policy tenant_managers_can_manage_product_groups
on public.product_groups
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

drop policy if exists tenant_members_can_select_product_group_items on public.product_group_items;
create policy tenant_members_can_select_product_group_items
on public.product_group_items
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_managers_can_manage_product_group_items on public.product_group_items;
create policy tenant_managers_can_manage_product_group_items
on public.product_group_items
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

drop policy if exists tenant_members_can_select_carts on public.carts;
create policy tenant_members_can_select_carts
on public.carts
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_managers_can_manage_carts on public.carts;
create policy tenant_managers_can_manage_carts
on public.carts
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]));

drop policy if exists tenant_members_can_select_cart_lines on public.cart_lines;
create policy tenant_members_can_select_cart_lines
on public.cart_lines
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_managers_can_manage_cart_lines on public.cart_lines;
create policy tenant_managers_can_manage_cart_lines
on public.cart_lines
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]));

drop policy if exists tenant_members_can_select_checkout_sessions on public.checkout_sessions;
create policy tenant_members_can_select_checkout_sessions
on public.checkout_sessions
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_managers_can_manage_checkout_sessions on public.checkout_sessions;
create policy tenant_managers_can_manage_checkout_sessions
on public.checkout_sessions
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]));

drop policy if exists tenant_members_can_select_ecommerce_order_metadata on public.ecommerce_order_metadata;
create policy tenant_members_can_select_ecommerce_order_metadata
on public.ecommerce_order_metadata
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_managers_can_manage_ecommerce_order_metadata on public.ecommerce_order_metadata;
create policy tenant_managers_can_manage_ecommerce_order_metadata
on public.ecommerce_order_metadata
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]));

drop policy if exists tenant_members_can_select_ecommerce_payment_attempts on public.ecommerce_payment_attempts;
create policy tenant_members_can_select_ecommerce_payment_attempts
on public.ecommerce_payment_attempts
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_managers_can_manage_ecommerce_payment_attempts on public.ecommerce_payment_attempts;
create policy tenant_managers_can_manage_ecommerce_payment_attempts
on public.ecommerce_payment_attempts
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]));

create index if not exists storefronts_tenant_id_idx on public.storefronts (tenant_id);
create index if not exists storefront_item_publications_tenant_id_idx on public.storefront_item_publications (tenant_id);
create index if not exists storefront_item_publications_storefront_status_idx on public.storefront_item_publications (storefront_id, status, is_visible);
create index if not exists storefront_navigation_nodes_storefront_idx on public.storefront_navigation_nodes (storefront_id, parent_id, sort_order);
create index if not exists product_groups_tenant_id_idx on public.product_groups (tenant_id);
create index if not exists carts_storefront_session_idx on public.carts (storefront_id, session_key);
create index if not exists cart_lines_cart_id_idx on public.cart_lines (cart_id);
create index if not exists checkout_sessions_storefront_idx on public.checkout_sessions (storefront_id, status);
create index if not exists ecommerce_order_metadata_storefront_idx on public.ecommerce_order_metadata (storefront_id, fulfillment_status);
create index if not exists ecommerce_payment_attempts_storefront_idx on public.ecommerce_payment_attempts (storefront_id, status);

insert into storage.buckets (id, name, public)
values ('storefront-assets', 'storefront-assets', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('tenant-assets', 'tenant-assets', false)
on conflict (id) do nothing;

create or replace view public.public_storefront_catalog as
select
  storefront.id as storefront_id,
  storefront.tenant_id,
  storefront.code as storefront_code,
  storefront.name as storefront_name,
  storefront.default_locale,
  storefront.active_locales,
  storefront.currency_code,
  storefront.stock_display_policy,
  publication.id as publication_id,
  publication.item_id,
  publication.seo_slug,
  publication.featured_rank,
  publication.sort_order,
  publication.metadata as publication_metadata,
  publication.storefront_category_slug,
  item.sku,
  item.barcode,
  item.item_type,
  item.base_price,
  item.track_inventory,
  item.allow_negative_stock,
  item.image_path,
  item.name_translations,
  item.description_translations,
  item.allow_sales_ecommerce,
  category.name_translations as category_name_translations,
  subcategory.name_translations as subcategory_name_translations,
  tax_profile.rate_percent as tax_rate_percent
from public.storefront_item_publications publication
join public.storefronts storefront
  on storefront.id = publication.storefront_id
join public.catalog_items item
  on item.id = publication.item_id
left join public.catalog_categories category
  on category.id = item.category_id
left join public.catalog_categories subcategory
  on subcategory.id = item.subcategory_id
left join public.tax_profiles tax_profile
  on tax_profile.id = item.tax_profile_id
where storefront.is_active = true
  and publication.status = 'published'
  and publication.is_visible = true
  and item.is_active = true
  and item.allow_sales_ecommerce = true
  and (publication.available_from is null or publication.available_from <= timezone('utc', now()))
  and (publication.available_to is null or publication.available_to >= timezone('utc', now()));

create or replace view public.public_storefront_navigation as
select
  storefront.id as storefront_id,
  storefront.tenant_id,
  storefront.code as storefront_code,
  node.id,
  node.parent_id,
  node.node_type,
  node.target_ref,
  node.sort_order,
  node.metadata,
  translation.locale,
  translation.label
from public.storefront_navigation_nodes node
join public.storefronts storefront
  on storefront.id = node.storefront_id
join public.storefront_navigation_node_translations translation
  on translation.node_id = node.id
where storefront.is_active = true
  and node.is_visible = true;

create or replace function public.create_ecommerce_order(
  p_tenant_id uuid,
  p_storefront_id uuid,
  p_checkout_session_id uuid,
  p_actor_id uuid,
  p_locale_code text,
  p_lines jsonb,
  p_totals jsonb,
  p_customer_payload jsonb,
  p_payment_payload jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_storefront record;
  v_checkout record;
  v_cart record;
  v_customer record;
  v_invoice_id uuid;
  v_payment_attempt_id uuid;
  v_payment_id uuid;
  v_line jsonb;
  v_line_id uuid;
  v_customer_id uuid;
  v_customer_group_id uuid;
  v_payment_term_id uuid;
  v_document_number text;
  v_sequence_number bigint;
  v_prefix text;
  v_order_status text;
  v_payment_status text;
  v_provider text;
begin
  select *
  into v_storefront
  from public.storefronts
  where id = p_storefront_id
    and tenant_id = p_tenant_id
    and is_active = true
  for update;

  if v_storefront.id is null then
    raise exception 'Storefront not found.';
  end if;

  select *
  into v_checkout
  from public.checkout_sessions
  where id = p_checkout_session_id
    and tenant_id = p_tenant_id
    and storefront_id = p_storefront_id
  for update;

  if v_checkout.id is null or v_checkout.status not in ('initiated', 'submitted') then
    raise exception 'Checkout session is not valid.';
  end if;

  select *
  into v_cart
  from public.carts
  where id = v_checkout.cart_id
    and tenant_id = p_tenant_id
  for update;

  if v_cart.id is null or v_cart.status <> 'active' then
    raise exception 'Cart is not valid.';
  end if;

  if p_lines is null or jsonb_array_length(p_lines) = 0 then
    raise exception 'Checkout lines are required.';
  end if;

  select id
  into v_customer_group_id
  from public.customer_groups
  where tenant_id = p_tenant_id
    and is_active = true
  order by created_at asc
  limit 1;

  select id
  into v_payment_term_id
  from public.payment_terms
  where tenant_id = p_tenant_id
    and is_active = true
  order by created_at asc
  limit 1;

  if v_customer_group_id is null or v_payment_term_id is null then
    raise exception 'Customer defaults are not configured.';
  end if;

  select *
  into v_customer
  from public.customers
  where tenant_id = p_tenant_id
    and lower(email) = lower(coalesce(p_customer_payload->>'email', ''))
  limit 1;

  if v_customer.id is null then
    insert into public.customers (
      tenant_id,
      customer_code,
      display_name,
      legal_name,
      email,
      phone,
      customer_group_id,
      default_payment_terms_id,
      preferred_locale,
      billing_address,
      shipping_address,
      is_active
    )
    values (
      p_tenant_id,
      'WEB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
      coalesce(nullif(p_customer_payload->>'full_name', ''), p_customer_payload->>'email'),
      nullif(p_customer_payload->>'company_name', ''),
      coalesce(p_customer_payload->>'email', ''),
      coalesce(p_customer_payload->>'phone', ''),
      v_customer_group_id,
      v_payment_term_id,
      coalesce(nullif(p_locale_code, ''), 'en'),
      coalesce(p_customer_payload->'billing_address', '{}'::jsonb),
      coalesce(p_customer_payload->'shipping_address', '{}'::jsonb, p_customer_payload->'billing_address', '{}'::jsonb),
      true
    )
    returning id into v_customer_id;
  else
    v_customer_id := v_customer.id;

    update public.customers
    set display_name = coalesce(nullif(p_customer_payload->>'full_name', ''), customers.display_name),
        phone = coalesce(nullif(p_customer_payload->>'phone', ''), customers.phone),
        preferred_locale = coalesce(nullif(p_locale_code, ''), customers.preferred_locale),
        billing_address = coalesce(p_customer_payload->'billing_address', customers.billing_address),
        shipping_address = coalesce(p_customer_payload->'shipping_address', customers.shipping_address, customers.billing_address),
        updated_at = timezone('utc', now())
    where id = v_customer_id;
  end if;

  insert into public.document_sequences (tenant_id, sequence_key, prefix, next_number)
  values (p_tenant_id, 'ecommerce_order', 'WEB', 1)
  on conflict (tenant_id, sequence_key) do nothing;

  update public.document_sequences
  set next_number = next_number + 1,
      updated_at = timezone('utc', now())
  where tenant_id = p_tenant_id
    and sequence_key = 'ecommerce_order'
  returning next_number - 1, prefix into v_sequence_number, v_prefix;

  if v_sequence_number is null then
    raise exception 'Document sequence allocation failed.';
  end if;

  v_document_number := v_prefix || '-' || lpad(v_sequence_number::text, 6, '0');
  v_payment_status := coalesce(nullif(p_payment_payload->>'status', ''), 'initiated');
  v_provider := coalesce(nullif(p_payment_payload->>'provider', ''), 'offline_placeholder');
  v_order_status := case when v_payment_status = 'captured' then 'paid' else 'issued' end;

  insert into public.invoices (
    tenant_id,
    branch_id,
    customer_id,
    payment_terms_id,
    status,
    sales_channel,
    source_storefront_id,
    document_number,
    issue_date,
    due_date,
    document_locale,
    locale_code,
    reference_number,
    customer_note,
    internal_note,
    currency_code,
    subtotal_amount,
    line_discount_amount_total,
    invoice_discount_amount,
    discount_amount,
    tax_amount,
    fee_amount,
    total_amount,
    paid_amount,
    balance_amount,
    issued_at,
    issued_by,
    snapshot_data
  )
  values (
    p_tenant_id,
    coalesce((v_storefront.checkout_config->>'default_branch_id')::uuid, null),
    v_customer_id,
    v_payment_term_id,
    v_order_status,
    'ecommerce',
    p_storefront_id,
    v_document_number,
    timezone('utc', now())::date,
    timezone('utc', now())::date,
    p_locale_code,
    p_locale_code,
    nullif(p_payment_payload->>'provider_reference', ''),
    nullif(p_customer_payload->>'order_note', ''),
    'eCommerce order',
    v_storefront.currency_code,
    coalesce((p_totals->>'subtotal')::numeric, 0),
    coalesce((p_totals->>'discount')::numeric, 0),
    0,
    coalesce((p_totals->>'discount')::numeric, 0),
    coalesce((p_totals->>'tax')::numeric, 0),
    0,
    coalesce((p_totals->>'total')::numeric, 0),
    case when v_payment_status = 'captured' then coalesce((p_totals->>'total')::numeric, 0) else 0 end,
    case when v_payment_status = 'captured' then 0 else coalesce((p_totals->>'total')::numeric, 0) end,
    timezone('utc', now()),
    p_actor_id,
    jsonb_build_object(
      'channel', 'ecommerce',
      'storefront_id', p_storefront_id,
      'checkout_session_id', p_checkout_session_id,
      'customer', p_customer_payload,
      'payment', p_payment_payload,
      'totals', p_totals
    )
  )
  returning id into v_invoice_id;

  for v_line in select * from jsonb_array_elements(p_lines)
  loop
    insert into public.invoice_lines (
      tenant_id,
      invoice_id,
      sort_order,
      line_no,
      line_type,
      item_id,
      description,
      quantity,
      unit_snapshot,
      unit_price,
      discount_type,
      discount_value,
      tax_profile_id,
      tax_rate,
      line_subtotal,
      line_discount_amount,
      line_tax_amount,
      line_total,
      source_inventory_location_id,
      metadata,
      line_snapshot
    )
    values (
      p_tenant_id,
      v_invoice_id,
      coalesce((v_line->>'sort_order')::integer, 0),
      coalesce((v_line->>'sort_order')::integer, 0) + 1,
      'item',
      (v_line->>'item_id')::uuid,
      v_line->>'description',
      coalesce((v_line->>'quantity')::numeric, 0),
      v_line->>'unit_snapshot',
      coalesce((v_line->>'unit_price')::numeric, 0),
      coalesce(v_line->>'discount_type', 'fixed'),
      coalesce((v_line->>'discount_value')::numeric, 0),
      nullif(v_line->>'tax_profile_id', '')::uuid,
      coalesce((v_line->>'tax_rate')::numeric, 0),
      coalesce((v_line->>'line_subtotal')::numeric, 0),
      coalesce((v_line->>'line_discount_amount')::numeric, 0),
      coalesce((v_line->>'line_tax_amount')::numeric, 0),
      coalesce((v_line->>'line_total')::numeric, 0),
      coalesce((v_storefront.checkout_config->>'default_inventory_location_id')::uuid, null),
      coalesce(v_line->'metadata', '{}'::jsonb),
      v_line
    )
    returning id into v_line_id;

    if coalesce((v_line->'metadata'->>'track_inventory')::boolean, false)
      and coalesce(v_storefront.checkout_config->>'stock_policy', 'reduce_on_order') = 'reduce_on_order'
    then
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
        source_document_line_id,
        metadata,
        created_by
      )
      values (
        p_tenant_id,
        coalesce((v_storefront.checkout_config->>'default_branch_id')::uuid, null),
        coalesce((v_storefront.checkout_config->>'default_inventory_location_id')::uuid, null),
        (v_line->>'item_id')::uuid,
        'ecommerce_sale',
        'ecommerce',
        -abs(coalesce((v_line->>'quantity')::numeric, 0)),
        v_line->>'unit_snapshot',
        'ecommerce_order',
        v_invoice_id,
        v_line_id,
        jsonb_build_object(
          'document_number', v_document_number,
          'storefront_id', p_storefront_id,
          'publication_id', v_line->>'publication_id'
        ),
        p_actor_id
      );
    end if;
  end loop;

  insert into public.ecommerce_order_metadata (
    tenant_id,
    sales_document_id,
    storefront_id,
    checkout_session_id,
    fulfillment_status,
    customer_email,
    shipping_payload,
    billing_payload,
    payload
  )
  values (
    p_tenant_id,
    v_invoice_id,
    p_storefront_id,
    p_checkout_session_id,
    'unfulfilled',
    p_customer_payload->>'email',
    p_customer_payload->'shipping_address',
    p_customer_payload->'billing_address',
    jsonb_build_object(
      'locale_code', p_locale_code,
      'payment_status', v_payment_status,
      'customer_payload', p_customer_payload
    )
  );

  insert into public.ecommerce_payment_attempts (
    tenant_id,
    storefront_id,
    sales_document_id,
    provider,
    provider_reference,
    status,
    payload
  )
  values (
    p_tenant_id,
    p_storefront_id,
    v_invoice_id,
    v_provider,
    nullif(p_payment_payload->>'provider_reference', ''),
    v_payment_status,
    coalesce(p_payment_payload, '{}'::jsonb)
  )
  returning id into v_payment_attempt_id;

  if v_payment_status = 'captured' then
    insert into public.invoice_payments (
      tenant_id,
      invoice_id,
      payment_date,
      payment_method,
      amount,
      reference,
      notes,
      created_by
    )
    values (
      p_tenant_id,
      v_invoice_id,
      timezone('utc', now())::date,
      v_provider,
      coalesce((p_totals->>'total')::numeric, 0),
      nullif(p_payment_payload->>'provider_reference', ''),
      'eCommerce payment capture',
      p_actor_id
    )
    returning id into v_payment_id;

    insert into public.payment_allocations (
      tenant_id,
      payment_id,
      invoice_id,
      allocated_amount,
      currency_code,
      created_by
    )
    values (
      p_tenant_id,
      v_payment_id,
      v_invoice_id,
      coalesce((p_totals->>'total')::numeric, 0),
      v_storefront.currency_code,
      p_actor_id
    );
  end if;

  update public.carts
  set status = 'converted',
      customer_id = v_customer_id,
      updated_at = timezone('utc', now())
  where id = v_cart.id;

  update public.checkout_sessions
  set status = 'completed',
      updated_at = timezone('utc', now())
  where id = p_checkout_session_id;

  insert into public.invoice_status_history (tenant_id, invoice_id, status, note, created_by)
  values (p_tenant_id, v_invoice_id, v_order_status, 'eCommerce order created', p_actor_id);

  insert into public.activity_log (
    tenant_id,
    entity_type,
    entity_id,
    action_type,
    actor_id,
    metadata
  )
  values (
    p_tenant_id,
    'invoice',
    v_invoice_id,
    'ecommerce_order_created',
    p_actor_id,
    jsonb_build_object(
      'document_number', v_document_number,
      'storefront_id', p_storefront_id,
      'checkout_session_id', p_checkout_session_id,
      'payment_attempt_id', v_payment_attempt_id,
      'sales_channel', 'ecommerce'
    )
  );

  return v_invoice_id;
end;
$$;
