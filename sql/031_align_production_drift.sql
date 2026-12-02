-- Production was created from an older schema; "create table if not exists" in 003-016 skipped tables that already
-- existed, so their columns never matched the code. This file only ADDS what the code needs: new columns, two missing
-- tables and a sync trigger. Nothing is dropped or renamed, and legacy columns keep working.
-- Deliberately NOT here (structural, needs approval): re-pointing legacy foreign keys (items -> catalog_items,
-- payments -> invoice_payments), enum value changes, and replacing stale function bodies.

-- 1) activity_log: the code writes action_type / actor_id / metadata; production has action / actor_user_id / payload.
alter table public.activity_log
  add column if not exists action_type text,
  add column if not exists actor_id uuid references auth.users (id) on delete set null,
  add column if not exists metadata jsonb;

update public.activity_log
set action_type = coalesce(action_type, action),
    actor_id = coalesce(actor_id, actor_user_id),
    metadata = coalesce(metadata, payload)
where action_type is null
   or (actor_id is null and actor_user_id is not null)
   or (metadata is null and payload is not null);

-- Keeps both column sets filled, so old readers and new writers agree (and the NOT NULL "action" is satisfied).
create or replace function public.activity_log_sync_legacy()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.action_type := coalesce(new.action_type, new.action);
  new.action := coalesce(new.action, new.action_type);
  new.actor_id := coalesce(new.actor_id, new.actor_user_id);
  new.actor_user_id := coalesce(new.actor_user_id, new.actor_id);
  new.metadata := coalesce(new.metadata, new.payload);
  new.payload := coalesce(new.payload, new.metadata);
  return new;
end;
$$;

drop trigger if exists activity_log_sync_legacy on public.activity_log;
create trigger activity_log_sync_legacy before insert or update on public.activity_log
  for each row execute function public.activity_log_sync_legacy();

create index if not exists activity_log_tenant_entity_idx
  on public.activity_log (tenant_id, entity_type, entity_id, created_at desc);

-- 2) inventory_movements: columns the code inserts. location_id becomes optional (the code posts without a bin).
alter table public.inventory_movements
  add column if not exists channel text,
  add column if not exists unit_snapshot text,
  add column if not exists source_document_type text,
  add column if not exists metadata jsonb,
  add column if not exists created_by uuid references auth.users (id) on delete set null;
alter table public.inventory_movements alter column location_id drop not null;

-- 3) invoices: source attribution required by AGENTS.md and used by POS and ecommerce.
alter table public.invoices
  add column if not exists source_salesperson_id uuid references auth.users (id) on delete set null,
  add column if not exists source_pos_terminal_id uuid references public.pos_terminals (id) on delete set null,
  add column if not exists source_storefront_id uuid references public.storefronts (id) on delete set null;
create index if not exists invoices_source_salesperson_idx on public.invoices (source_salesperson_id);
create index if not exists invoices_source_pos_terminal_idx on public.invoices (source_pos_terminal_id);
create index if not exists invoices_source_storefront_idx on public.invoices (source_storefront_id);

-- 4) payment_allocations: columns the code inserts; sales_document_id becomes optional (new rows use invoice_id).
alter table public.payment_allocations
  add column if not exists invoice_id uuid references public.invoices (id) on delete cascade,
  add column if not exists currency_code text not null default 'CHF',
  add column if not exists created_by uuid references auth.users (id) on delete set null;
alter table public.payment_allocations alter column sales_document_id drop not null;
create index if not exists payment_allocations_invoice_id_idx on public.payment_allocations (invoice_id);

-- 5) invoice_workflow_settings (from sql/007): issuing an invoice reads it and fails without it.
create table if not exists public.invoice_workflow_settings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null unique references public.tenants (id) on delete cascade,
  post_stock_on_issue boolean not null default true,
  issued_template_version text not null default 'v1',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);
alter table public.invoice_workflow_settings enable row level security;
drop policy if exists tenant_members_can_select_invoice_workflow_settings on public.invoice_workflow_settings;
create policy tenant_members_can_select_invoice_workflow_settings on public.invoice_workflow_settings
  for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_invoice_workflow_settings on public.invoice_workflow_settings;
create policy tenant_managers_can_manage_invoice_workflow_settings on public.invoice_workflow_settings
  for all to authenticated
  using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
  with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));
drop trigger if exists touch_invoice_workflow_settings_updated_at on public.invoice_workflow_settings;
create trigger touch_invoice_workflow_settings_updated_at before update on public.invoice_workflow_settings
  for each row execute function public.touch_updated_at();
insert into public.invoice_workflow_settings (tenant_id)
select t.id from public.tenants t
on conflict (tenant_id) do nothing;

-- 6) document_delivery_logs (sql/015 + 016 shape): the invoice detail page and email/print logging read and write it.
create table if not exists public.document_delivery_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  sales_document_id uuid null,
  delivery_type text check (delivery_type is null or delivery_type in ('email', 'print', 'download')),
  recipient_email text,
  locale_code text,
  document_type text check (document_type is null or document_type in ('invoice')),
  document_id uuid null,
  channel text check (channel is null or channel in ('email', 'print', 'download')),
  status text not null check (status in ('pending', 'sent', 'failed', 'printed', 'downloaded')),
  recipient text,
  provider text,
  provider_reference text,
  error_message text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);
create index if not exists document_delivery_logs_tenant_document_idx
  on public.document_delivery_logs (tenant_id, sales_document_id, created_at desc);
create index if not exists document_delivery_logs_legacy_document_idx
  on public.document_delivery_logs (tenant_id, document_type, document_id, created_at desc);
alter table public.document_delivery_logs enable row level security;
drop policy if exists tenant_members_can_select_document_delivery_logs on public.document_delivery_logs;
create policy tenant_members_can_select_document_delivery_logs on public.document_delivery_logs
  for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_staff_can_manage_document_delivery_logs on public.document_delivery_logs;
create policy tenant_staff_can_manage_document_delivery_logs on public.document_delivery_logs
  for all to authenticated
  using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]))
  with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]));

-- 7) Storefront columns the admin and public shop pages select (sql/012).
alter table public.storefronts
  add column if not exists seo_defaults jsonb not null default '{}'::jsonb,
  add column if not exists legal_config jsonb not null default '{}'::jsonb;
alter table public.storefront_item_content_translations
  add column if not exists hero_image_path text,
  add column if not exists badge_label text,
  add column if not exists created_at timestamptz not null default timezone('utc', now()),
  add column if not exists updated_at timestamptz not null default timezone('utc', now());
alter table public.storefront_navigation_node_translations
  add column if not exists created_at timestamptz not null default timezone('utc', now()),
  add column if not exists updated_at timestamptz not null default timezone('utc', now());
