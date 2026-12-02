alter table public.tenants enable row level security;
alter table public.tenant_memberships enable row level security;
alter table public.branches enable row level security;
alter table public.tax_profiles enable row level security;
alter table public.payment_terms enable row level security;
alter table public.customer_groups enable row level security;
alter table public.catalog_categories enable row level security;
alter table public.catalog_items enable row level security;
alter table public.customers enable row level security;
alter table public.customer_item_prices enable row level security;
alter table public.customer_group_item_prices enable row level security;
alter table public.discount_rules enable row level security;
alter table public.tenant_subscriptions enable row level security;
alter table public.subscription_usage_counters enable row level security;
alter table public.document_sequences enable row level security;
alter table public.reminder_settings enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_lines enable row level security;
alter table public.invoice_status_history enable row level security;
alter table public.invoice_payments enable row level security;
alter table public.reminder_logs enable row level security;
alter table public.inventory_movements enable row level security;
alter table storage.objects enable row level security;

drop policy if exists "tenant members can read their tenant" on public.tenants;
drop policy if exists "tenant members can read memberships in their tenant" on public.tenant_memberships;
drop policy if exists "tenant members can read branches in their tenant" on public.branches;
drop policy if exists "tenant members can read tax profiles" on public.tax_profiles;
drop policy if exists "tenant members can manage tax profiles" on public.tax_profiles;
drop policy if exists "tenant members can read payment terms" on public.payment_terms;
drop policy if exists "tenant members can manage payment terms" on public.payment_terms;
drop policy if exists "tenant members can read customer groups" on public.customer_groups;
drop policy if exists "tenant members can manage customer groups" on public.customer_groups;
drop policy if exists "tenant members can manage categories" on public.catalog_categories;
drop policy if exists "tenant members can manage items" on public.catalog_items;
drop policy if exists "tenant members can manage customers" on public.customers;
drop policy if exists "tenant members can manage customer specific prices" on public.customer_item_prices;
drop policy if exists "tenant members can manage customer group prices" on public.customer_group_item_prices;
drop policy if exists "tenant members can manage discount rules" on public.discount_rules;
drop policy if exists "tenant members can upload product media" on storage.objects;
drop policy if exists "tenant members can view product media" on storage.objects;
drop policy if exists "tenant members can update product media" on storage.objects;
drop policy if exists "tenant members can read subscriptions" on public.tenant_subscriptions;
drop policy if exists "tenant members can read usage counters" on public.subscription_usage_counters;
drop policy if exists "tenant members can read document sequences" on public.document_sequences;
drop policy if exists "tenant members can read reminder settings" on public.reminder_settings;
drop policy if exists "tenant members can manage reminder settings" on public.reminder_settings;
drop policy if exists "tenant members can manage invoices" on public.invoices;
drop policy if exists "tenant members can manage invoice lines" on public.invoice_lines;
drop policy if exists "tenant members can read invoice status history" on public.invoice_status_history;
drop policy if exists "tenant members can read payments" on public.invoice_payments;
drop policy if exists "tenant members can read reminders" on public.reminder_logs;
drop policy if exists "tenant members can read inventory movements" on public.inventory_movements;

create policy tenant_members_can_select_tenants
on public.tenants
for select
to authenticated
using (public.is_tenant_member(id));

create policy tenant_owner_admin_can_update_tenants
on public.tenants
for update
to authenticated
using (public.has_any_tenant_role(id, array['owner', 'admin']::public.app_role[]))
with check (public.has_any_tenant_role(id, array['owner', 'admin']::public.app_role[]));

create policy tenant_members_can_select_memberships
on public.tenant_memberships
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_owner_admin_can_insert_memberships
on public.tenant_memberships
for insert
to authenticated
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

create policy tenant_owner_admin_can_update_memberships
on public.tenant_memberships
for update
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

create policy tenant_owner_admin_can_delete_memberships
on public.tenant_memberships
for delete
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

create policy tenant_members_can_select_branches
on public.branches
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_manager_can_insert_branches
on public.branches
for insert
to authenticated
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

create policy tenant_manager_can_update_branches
on public.branches
for update
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

create policy tenant_owner_admin_can_delete_branches
on public.branches
for delete
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

create policy tenant_members_can_select_tax_profiles
on public.tax_profiles
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_manager_can_insert_tax_profiles
on public.tax_profiles
for insert
to authenticated
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

create policy tenant_manager_can_update_tax_profiles
on public.tax_profiles
for update
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

create policy tenant_owner_admin_can_delete_tax_profiles
on public.tax_profiles
for delete
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

create policy tenant_members_can_select_payment_terms
on public.payment_terms
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_manager_can_insert_payment_terms
on public.payment_terms
for insert
to authenticated
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

create policy tenant_manager_can_update_payment_terms
on public.payment_terms
for update
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

create policy tenant_owner_admin_can_delete_payment_terms
on public.payment_terms
for delete
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

create policy tenant_members_can_select_customer_groups
on public.customer_groups
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_manager_can_insert_customer_groups
on public.customer_groups
for insert
to authenticated
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

create policy tenant_manager_can_update_customer_groups
on public.customer_groups
for update
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

create policy tenant_owner_admin_can_delete_customer_groups
on public.customer_groups
for delete
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

create policy tenant_members_can_select_catalog_categories
on public.catalog_categories
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_manager_can_insert_catalog_categories
on public.catalog_categories
for insert
to authenticated
with check (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and (
    parent_id is null
    or exists (
      select 1
      from public.catalog_categories parent_category
      where parent_category.id = catalog_categories.parent_id
        and parent_category.tenant_id = catalog_categories.tenant_id
    )
  )
);

create policy tenant_manager_can_update_catalog_categories
on public.catalog_categories
for update
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and (
    parent_id is null
    or exists (
      select 1
      from public.catalog_categories parent_category
      where parent_category.id = catalog_categories.parent_id
        and parent_category.tenant_id = catalog_categories.tenant_id
    )
  )
);

create policy tenant_owner_admin_can_delete_catalog_categories
on public.catalog_categories
for delete
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

create policy tenant_members_can_select_catalog_items
on public.catalog_items
for select
to authenticated
using (public.is_tenant_member(tenant_id));

-- Related lookup rows must resolve inside the same tenant to prevent cross-tenant foreign-key references.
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
  and exists (
    select 1
    from public.catalog_categories subcategory_row
    where subcategory_row.id = catalog_items.subcategory_id
      and subcategory_row.tenant_id = catalog_items.tenant_id
  )
  and exists (
    select 1
    from public.tax_profiles tax_row
    where tax_row.id = catalog_items.tax_profile_id
      and tax_row.tenant_id = catalog_items.tenant_id
  )
);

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
  and exists (
    select 1
    from public.catalog_categories subcategory_row
    where subcategory_row.id = catalog_items.subcategory_id
      and subcategory_row.tenant_id = catalog_items.tenant_id
  )
  and exists (
    select 1
    from public.tax_profiles tax_row
    where tax_row.id = catalog_items.tax_profile_id
      and tax_row.tenant_id = catalog_items.tenant_id
  )
);

create policy tenant_owner_admin_can_delete_catalog_items
on public.catalog_items
for delete
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

create policy tenant_members_can_select_customers
on public.customers
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_manager_can_insert_customers
on public.customers
for insert
to authenticated
with check (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and exists (
    select 1
    from public.customer_groups group_row
    where group_row.id = customers.customer_group_id
      and group_row.tenant_id = customers.tenant_id
  )
  and exists (
    select 1
    from public.payment_terms term_row
    where term_row.id = customers.default_payment_terms_id
      and term_row.tenant_id = customers.tenant_id
  )
);

create policy tenant_manager_can_update_customers
on public.customers
for update
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and exists (
    select 1
    from public.customer_groups group_row
    where group_row.id = customers.customer_group_id
      and group_row.tenant_id = customers.tenant_id
  )
  and exists (
    select 1
    from public.payment_terms term_row
    where term_row.id = customers.default_payment_terms_id
      and term_row.tenant_id = customers.tenant_id
  )
);

create policy tenant_owner_admin_can_delete_customers
on public.customers
for delete
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

create policy tenant_members_can_select_customer_item_prices
on public.customer_item_prices
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_manager_can_insert_customer_item_prices
on public.customer_item_prices
for insert
to authenticated
with check (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and exists (
    select 1
    from public.customers customer_row
    where customer_row.id = customer_item_prices.customer_id
      and customer_row.tenant_id = customer_item_prices.tenant_id
  )
  and exists (
    select 1
    from public.catalog_items item_row
    where item_row.id = customer_item_prices.item_id
      and item_row.tenant_id = customer_item_prices.tenant_id
  )
);

create policy tenant_manager_can_update_customer_item_prices
on public.customer_item_prices
for update
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and exists (
    select 1
    from public.customers customer_row
    where customer_row.id = customer_item_prices.customer_id
      and customer_row.tenant_id = customer_item_prices.tenant_id
  )
  and exists (
    select 1
    from public.catalog_items item_row
    where item_row.id = customer_item_prices.item_id
      and item_row.tenant_id = customer_item_prices.tenant_id
  )
);

create policy tenant_owner_admin_can_delete_customer_item_prices
on public.customer_item_prices
for delete
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

create policy tenant_members_can_select_customer_group_item_prices
on public.customer_group_item_prices
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_manager_can_insert_customer_group_item_prices
on public.customer_group_item_prices
for insert
to authenticated
with check (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and exists (
    select 1
    from public.customer_groups group_row
    where group_row.id = customer_group_item_prices.customer_group_id
      and group_row.tenant_id = customer_group_item_prices.tenant_id
  )
  and exists (
    select 1
    from public.catalog_items item_row
    where item_row.id = customer_group_item_prices.item_id
      and item_row.tenant_id = customer_group_item_prices.tenant_id
  )
);

create policy tenant_manager_can_update_customer_group_item_prices
on public.customer_group_item_prices
for update
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and exists (
    select 1
    from public.customer_groups group_row
    where group_row.id = customer_group_item_prices.customer_group_id
      and group_row.tenant_id = customer_group_item_prices.tenant_id
  )
  and exists (
    select 1
    from public.catalog_items item_row
    where item_row.id = customer_group_item_prices.item_id
      and item_row.tenant_id = customer_group_item_prices.tenant_id
  )
);

create policy tenant_owner_admin_can_delete_customer_group_item_prices
on public.customer_group_item_prices
for delete
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

create policy tenant_members_can_select_discount_rules
on public.discount_rules
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_manager_can_insert_discount_rules
on public.discount_rules
for insert
to authenticated
with check (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and (
    customer_id is null
    or exists (
      select 1
      from public.customers customer_row
      where customer_row.id = discount_rules.customer_id
        and customer_row.tenant_id = discount_rules.tenant_id
    )
  )
  and (
    customer_group_id is null
    or exists (
      select 1
      from public.customer_groups group_row
      where group_row.id = discount_rules.customer_group_id
        and group_row.tenant_id = discount_rules.tenant_id
    )
  )
  and (
    item_id is null
    or exists (
      select 1
      from public.catalog_items item_row
      where item_row.id = discount_rules.item_id
        and item_row.tenant_id = discount_rules.tenant_id
    )
  )
);

create policy tenant_manager_can_update_discount_rules
on public.discount_rules
for update
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and (
    customer_id is null
    or exists (
      select 1
      from public.customers customer_row
      where customer_row.id = discount_rules.customer_id
        and customer_row.tenant_id = discount_rules.tenant_id
    )
  )
  and (
    customer_group_id is null
    or exists (
      select 1
      from public.customer_groups group_row
      where group_row.id = discount_rules.customer_group_id
        and group_row.tenant_id = discount_rules.tenant_id
    )
  )
  and (
    item_id is null
    or exists (
      select 1
      from public.catalog_items item_row
      where item_row.id = discount_rules.item_id
        and item_row.tenant_id = discount_rules.tenant_id
    )
  )
);

create policy tenant_owner_admin_can_delete_discount_rules
on public.discount_rules
for delete
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

create policy tenant_members_can_select_tenant_subscriptions
on public.tenant_subscriptions
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_members_can_select_usage_counters
on public.subscription_usage_counters
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_members_can_select_document_sequences
on public.document_sequences
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_members_can_select_reminder_settings
on public.reminder_settings
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_manager_can_insert_reminder_settings
on public.reminder_settings
for insert
to authenticated
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

create policy tenant_manager_can_update_reminder_settings
on public.reminder_settings
for update
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

create policy tenant_owner_admin_can_delete_reminder_settings
on public.reminder_settings
for delete
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin']::public.app_role[]));

create policy tenant_members_can_select_invoices
on public.invoices
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_manager_can_insert_invoices
on public.invoices
for insert
to authenticated
with check (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and exists (
    select 1
    from public.branches branch_row
    where branch_row.id = invoices.branch_id
      and branch_row.tenant_id = invoices.tenant_id
  )
  and exists (
    select 1
    from public.customers customer_row
    where customer_row.id = invoices.customer_id
      and customer_row.tenant_id = invoices.tenant_id
  )
);

create policy tenant_manager_can_update_invoices
on public.invoices
for update
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and exists (
    select 1
    from public.branches branch_row
    where branch_row.id = invoices.branch_id
      and branch_row.tenant_id = invoices.tenant_id
  )
  and exists (
    select 1
    from public.customers customer_row
    where customer_row.id = invoices.customer_id
      and customer_row.tenant_id = invoices.tenant_id
  )
);

create policy tenant_manager_can_delete_draft_invoices
on public.invoices
for delete
to authenticated
using (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and status = 'draft'
);

create policy tenant_members_can_select_invoice_lines
on public.invoice_lines
for select
to authenticated
using (public.is_tenant_member(tenant_id));

-- Line writes are limited to draft invoices so issued snapshot data cannot be mutated through RLS-authorized clients.
create policy tenant_manager_can_insert_invoice_lines
on public.invoice_lines
for insert
to authenticated
with check (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and exists (
    select 1
    from public.invoices invoice_row
    where invoice_row.id = invoice_lines.invoice_id
      and invoice_row.tenant_id = invoice_lines.tenant_id
      and invoice_row.status = 'draft'
  )
  and (
    item_id is null
    or exists (
      select 1
      from public.catalog_items item_row
      where item_row.id = invoice_lines.item_id
        and item_row.tenant_id = invoice_lines.tenant_id
    )
  )
  and exists (
    select 1
    from public.tax_profiles tax_row
    where tax_row.id = invoice_lines.tax_profile_id
      and tax_row.tenant_id = invoice_lines.tenant_id
  )
);

create policy tenant_manager_can_update_invoice_lines
on public.invoice_lines
for update
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and exists (
    select 1
    from public.invoices invoice_row
    where invoice_row.id = invoice_lines.invoice_id
      and invoice_row.tenant_id = invoice_lines.tenant_id
      and invoice_row.status = 'draft'
  )
  and (
    item_id is null
    or exists (
      select 1
      from public.catalog_items item_row
      where item_row.id = invoice_lines.item_id
        and item_row.tenant_id = invoice_lines.tenant_id
    )
  )
  and exists (
    select 1
    from public.tax_profiles tax_row
    where tax_row.id = invoice_lines.tax_profile_id
      and tax_row.tenant_id = invoice_lines.tenant_id
  )
);

create policy tenant_manager_can_delete_draft_invoice_lines
on public.invoice_lines
for delete
to authenticated
using (
  public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[])
  and exists (
    select 1
    from public.invoices invoice_row
    where invoice_row.id = invoice_lines.invoice_id
      and invoice_row.tenant_id = invoice_lines.tenant_id
      and invoice_row.status = 'draft'
  )
);

create policy tenant_members_can_select_invoice_status_history
on public.invoice_status_history
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_members_can_select_invoice_payments
on public.invoice_payments
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_members_can_select_reminder_logs
on public.reminder_logs
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy tenant_members_can_select_inventory_movements
on public.inventory_movements
for select
to authenticated
using (public.is_tenant_member(tenant_id));

-- Storage bucket policies rely on the first path segment being the tenant uuid.
create policy tenant_members_can_select_tenant_assets
on storage.objects
for select
to authenticated
using (
  bucket_id = 'tenant-assets'
  and public.is_tenant_member(public.storage_tenant_id_from_object_path(name))
  and split_part(name, '/', 2) in ('logos', 'templates')
);

create policy tenant_managers_can_insert_tenant_assets
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'tenant-assets'
  and public.has_any_tenant_role(public.storage_tenant_id_from_object_path(name), array['owner', 'admin', 'manager']::public.app_role[])
  and split_part(name, '/', 2) in ('logos', 'templates')
);

create policy tenant_managers_can_update_tenant_assets
on storage.objects
for update
to authenticated
using (
  bucket_id = 'tenant-assets'
  and public.has_any_tenant_role(public.storage_tenant_id_from_object_path(name), array['owner', 'admin', 'manager']::public.app_role[])
  and split_part(name, '/', 2) in ('logos', 'templates')
)
with check (
  bucket_id = 'tenant-assets'
  and public.has_any_tenant_role(public.storage_tenant_id_from_object_path(name), array['owner', 'admin', 'manager']::public.app_role[])
  and split_part(name, '/', 2) in ('logos', 'templates')
);

create policy tenant_managers_can_delete_tenant_assets
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'tenant-assets'
  and public.has_any_tenant_role(public.storage_tenant_id_from_object_path(name), array['owner', 'admin', 'manager']::public.app_role[])
  and split_part(name, '/', 2) in ('logos', 'templates')
);

create policy tenant_members_can_select_product_media
on storage.objects
for select
to authenticated
using (
  bucket_id = 'product-media'
  and public.is_tenant_member(public.storage_tenant_id_from_object_path(name))
  and split_part(name, '/', 2) = 'items'
);

create policy tenant_managers_can_insert_product_media
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'product-media'
  and public.has_any_tenant_role(public.storage_tenant_id_from_object_path(name), array['owner', 'admin', 'manager']::public.app_role[])
  and split_part(name, '/', 2) = 'items'
);

create policy tenant_managers_can_update_product_media
on storage.objects
for update
to authenticated
using (
  bucket_id = 'product-media'
  and public.has_any_tenant_role(public.storage_tenant_id_from_object_path(name), array['owner', 'admin', 'manager']::public.app_role[])
  and split_part(name, '/', 2) = 'items'
)
with check (
  bucket_id = 'product-media'
  and public.has_any_tenant_role(public.storage_tenant_id_from_object_path(name), array['owner', 'admin', 'manager']::public.app_role[])
  and split_part(name, '/', 2) = 'items'
);

create policy tenant_managers_can_delete_product_media
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'product-media'
  and public.has_any_tenant_role(public.storage_tenant_id_from_object_path(name), array['owner', 'admin', 'manager']::public.app_role[])
  and split_part(name, '/', 2) = 'items'
);

create policy tenant_members_can_select_document_exports
on storage.objects
for select
to authenticated
using (
  bucket_id = 'document-exports'
  and public.is_tenant_member(public.storage_tenant_id_from_object_path(name))
  and split_part(name, '/', 2) in ('invoices', 'reminders')
);

create policy tenant_managers_can_insert_document_exports
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'document-exports'
  and public.has_any_tenant_role(public.storage_tenant_id_from_object_path(name), array['owner', 'admin', 'manager']::public.app_role[])
  and split_part(name, '/', 2) in ('invoices', 'reminders')
);

create policy tenant_managers_can_update_document_exports
on storage.objects
for update
to authenticated
using (
  bucket_id = 'document-exports'
  and public.has_any_tenant_role(public.storage_tenant_id_from_object_path(name), array['owner', 'admin', 'manager']::public.app_role[])
  and split_part(name, '/', 2) in ('invoices', 'reminders')
)
with check (
  bucket_id = 'document-exports'
  and public.has_any_tenant_role(public.storage_tenant_id_from_object_path(name), array['owner', 'admin', 'manager']::public.app_role[])
  and split_part(name, '/', 2) in ('invoices', 'reminders')
);

create policy tenant_managers_can_delete_document_exports
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'document-exports'
  and public.has_any_tenant_role(public.storage_tenant_id_from_object_path(name), array['owner', 'admin', 'manager']::public.app_role[])
  and split_part(name, '/', 2) in ('invoices', 'reminders')
);
