do $$
begin
  if not exists (
    select 1
    from pg_type
    where typnamespace = 'public'::regnamespace
      and typname = 'app_role'
  ) then
    create type public.app_role as enum ('owner', 'admin', 'manager', 'staff');
  end if;
end
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create or replace function public.is_tenant_member(p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    exists (
      select 1
      from public.tenant_memberships tm
      where tm.tenant_id = p_tenant_id
        and tm.user_id = auth.uid()
    ),
    false
  );
$$;

create or replace function public.has_tenant_role(p_tenant_id uuid, p_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    exists (
      select 1
      from public.tenant_memberships tm
      where tm.tenant_id = p_tenant_id
        and tm.user_id = auth.uid()
        and tm.role = p_role::text
    ),
    false
  );
$$;

create or replace function public.has_any_tenant_role(p_tenant_id uuid, p_roles public.app_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    exists (
      select 1
      from public.tenant_memberships tm
      where tm.tenant_id = p_tenant_id
        and tm.user_id = auth.uid()
        and tm.role = any (
          select unnest(p_roles)::text
        )
    ),
    false
  );
$$;

create or replace function public.storage_tenant_id_from_object_path(p_object_name text)
returns uuid
language sql
stable
set search_path = public
as $$
  select case
    when split_part(coalesce(p_object_name, ''), '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      then split_part(p_object_name, '/', 1)::uuid
    else null
  end;
$$;

comment on function public.storage_tenant_id_from_object_path(text) is
'Extracts the tenant id from the first path segment for tenant-scoped storage objects.';

create index if not exists tenants_created_by_idx
  on public.tenants (created_by);

create index if not exists tenant_memberships_user_id_idx
  on public.tenant_memberships (user_id);

create index if not exists tenant_memberships_tenant_id_role_idx
  on public.tenant_memberships (tenant_id, role);

create index if not exists branches_tenant_id_idx
  on public.branches (tenant_id);

create index if not exists tax_profiles_tenant_id_idx
  on public.tax_profiles (tenant_id);

create index if not exists payment_terms_tenant_id_idx
  on public.payment_terms (tenant_id);

create index if not exists customer_groups_tenant_id_idx
  on public.customer_groups (tenant_id);

create index if not exists catalog_categories_tenant_id_idx
  on public.catalog_categories (tenant_id);

create index if not exists catalog_categories_parent_id_idx
  on public.catalog_categories (parent_id);

create index if not exists catalog_items_tenant_id_idx
  on public.catalog_items (tenant_id);

create index if not exists catalog_items_category_id_idx
  on public.catalog_items (category_id);

create index if not exists catalog_items_subcategory_id_idx
  on public.catalog_items (subcategory_id);

create index if not exists catalog_items_tax_profile_id_idx
  on public.catalog_items (tax_profile_id);

create index if not exists customers_tenant_id_idx
  on public.customers (tenant_id);

create index if not exists customers_customer_group_id_idx
  on public.customers (customer_group_id);

create index if not exists customers_default_payment_terms_id_idx
  on public.customers (default_payment_terms_id);

create index if not exists customer_item_prices_tenant_id_idx
  on public.customer_item_prices (tenant_id);

create index if not exists customer_item_prices_customer_id_idx
  on public.customer_item_prices (customer_id);

create index if not exists customer_item_prices_item_id_idx
  on public.customer_item_prices (item_id);

create index if not exists customer_group_item_prices_tenant_id_idx
  on public.customer_group_item_prices (tenant_id);

create index if not exists customer_group_item_prices_group_id_idx
  on public.customer_group_item_prices (customer_group_id);

create index if not exists customer_group_item_prices_item_id_idx
  on public.customer_group_item_prices (item_id);

create index if not exists discount_rules_tenant_id_idx
  on public.discount_rules (tenant_id);

create index if not exists discount_rules_customer_id_idx
  on public.discount_rules (customer_id);

create index if not exists discount_rules_customer_group_id_idx
  on public.discount_rules (customer_group_id);

create index if not exists discount_rules_item_id_idx
  on public.discount_rules (item_id);

create index if not exists tenant_subscriptions_tenant_id_idx
  on public.tenant_subscriptions (tenant_id);

create index if not exists subscription_usage_counters_tenant_id_idx
  on public.subscription_usage_counters (tenant_id);

create index if not exists subscription_usage_counters_tenant_month_idx
  on public.subscription_usage_counters (tenant_id, usage_month);

create index if not exists document_sequences_tenant_id_idx
  on public.document_sequences (tenant_id);

create index if not exists reminder_settings_tenant_id_idx
  on public.reminder_settings (tenant_id);

create index if not exists invoices_tenant_id_idx
  on public.invoices (tenant_id);

create index if not exists invoices_branch_id_idx
  on public.invoices (branch_id);

create index if not exists invoices_customer_id_idx
  on public.invoices (customer_id);

create index if not exists invoices_tenant_status_due_date_idx
  on public.invoices (tenant_id, status, due_date);

create index if not exists invoice_lines_tenant_id_idx
  on public.invoice_lines (tenant_id);

create index if not exists invoice_lines_invoice_id_idx
  on public.invoice_lines (invoice_id);

create index if not exists invoice_lines_item_id_idx
  on public.invoice_lines (item_id);

create index if not exists invoice_lines_tax_profile_id_idx
  on public.invoice_lines (tax_profile_id);

create index if not exists invoice_status_history_tenant_id_idx
  on public.invoice_status_history (tenant_id);

create index if not exists invoice_status_history_invoice_id_idx
  on public.invoice_status_history (invoice_id);

create index if not exists invoice_payments_tenant_id_idx
  on public.invoice_payments (tenant_id);

create index if not exists invoice_payments_invoice_id_idx
  on public.invoice_payments (invoice_id);

create index if not exists reminder_logs_tenant_id_idx
  on public.reminder_logs (tenant_id);

create index if not exists reminder_logs_invoice_id_idx
  on public.reminder_logs (invoice_id);

create index if not exists inventory_movements_tenant_id_idx
  on public.inventory_movements (tenant_id);

create index if not exists inventory_movements_branch_id_idx
  on public.inventory_movements (branch_id);

create index if not exists inventory_movements_item_id_idx
  on public.inventory_movements (item_id);

create index if not exists inventory_movements_source_document_idx
  on public.inventory_movements (source_document_type, source_document_id);

create index if not exists storage_objects_bucket_name_idx
  on storage.objects (bucket_id, name);

insert into storage.buckets (id, name, public)
values
  ('tenant-assets', 'tenant-assets', false),
  ('product-media', 'product-media', false),
  ('document-exports', 'document-exports', false)
on conflict (id) do update
set public = excluded.public;

drop trigger if exists touch_catalog_items_updated_at on public.catalog_items;
create trigger touch_catalog_items_updated_at
before update on public.catalog_items
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_customers_updated_at on public.customers;
create trigger touch_customers_updated_at
before update on public.customers
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_tenant_subscriptions_updated_at on public.tenant_subscriptions;
create trigger touch_tenant_subscriptions_updated_at
before update on public.tenant_subscriptions
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_subscription_usage_counters_updated_at on public.subscription_usage_counters;
create trigger touch_subscription_usage_counters_updated_at
before update on public.subscription_usage_counters
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_document_sequences_updated_at on public.document_sequences;
create trigger touch_document_sequences_updated_at
before update on public.document_sequences
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_reminder_settings_updated_at on public.reminder_settings;
create trigger touch_reminder_settings_updated_at
before update on public.reminder_settings
for each row
execute function public.touch_updated_at();

drop trigger if exists touch_invoices_updated_at on public.invoices;
create trigger touch_invoices_updated_at
before update on public.invoices
for each row
execute function public.touch_updated_at();
