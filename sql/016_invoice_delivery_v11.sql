do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'sales_documents'
  ) then
    execute $sql$
      alter table public.sales_documents
        add column if not exists sent_at timestamptz,
        add column if not exists last_emailed_at timestamptz,
        add column if not exists last_printed_at timestamptz,
        add column if not exists email_recipient_snapshot text
    $sql$;
  end if;
end
$$;

alter table if exists public.invoices
  add column if not exists sent_at timestamptz,
  add column if not exists last_emailed_at timestamptz,
  add column if not exists last_printed_at timestamptz,
  add column if not exists email_recipient_snapshot text;

create table if not exists public.document_delivery_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  sales_document_id uuid null,
  delivery_type text,
  recipient_email text,
  provider text,
  provider_reference text,
  status text not null check (status in ('pending', 'sent', 'failed', 'printed', 'downloaded')),
  locale_code text,
  error_message text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.document_delivery_logs
  add column if not exists document_type text,
  add column if not exists document_id uuid,
  add column if not exists channel text,
  add column if not exists recipient text;

update public.document_delivery_logs
set sales_document_id = coalesce(sales_document_id, document_id),
    delivery_type = coalesce(delivery_type, channel),
    recipient_email = coalesce(recipient_email, recipient)
where sales_document_id is null
   or delivery_type is null
   or recipient_email is null;

do $$
begin
  if exists (
    select 1
    from information_schema.table_constraints
    where table_schema = 'public'
      and table_name = 'document_delivery_logs'
      and constraint_name = 'document_delivery_logs_status_check'
  ) then
    alter table public.document_delivery_logs
      drop constraint document_delivery_logs_status_check;
  end if;
end
$$;

alter table public.document_delivery_logs
  add constraint document_delivery_logs_status_check
  check (status in ('pending', 'sent', 'failed', 'printed', 'downloaded'));

do $$
begin
  if exists (
    select 1
    from information_schema.table_constraints
    where table_schema = 'public'
      and table_name = 'document_delivery_logs'
      and constraint_name = 'document_delivery_logs_document_type_check'
  ) then
    alter table public.document_delivery_logs
      drop constraint document_delivery_logs_document_type_check;
  end if;
end
$$;

alter table public.document_delivery_logs
  add constraint document_delivery_logs_document_type_check
  check (document_type is null or document_type in ('invoice'));

do $$
begin
  if exists (
    select 1
    from information_schema.table_constraints
    where table_schema = 'public'
      and table_name = 'document_delivery_logs'
      and constraint_name = 'document_delivery_logs_channel_check'
  ) then
    alter table public.document_delivery_logs
      drop constraint document_delivery_logs_channel_check;
  end if;
end
$$;

alter table public.document_delivery_logs
  add constraint document_delivery_logs_channel_check
  check (channel is null or channel in ('email', 'print', 'download'));

do $$
begin
  if exists (
    select 1
    from information_schema.table_constraints
    where table_schema = 'public'
      and table_name = 'document_delivery_logs'
      and constraint_name = 'document_delivery_logs_delivery_type_check'
  ) then
    alter table public.document_delivery_logs
      drop constraint document_delivery_logs_delivery_type_check;
  end if;
end
$$;

alter table public.document_delivery_logs
  add constraint document_delivery_logs_delivery_type_check
  check (delivery_type is null or delivery_type in ('email', 'print', 'download'));

do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'sales_documents'
  ) then
    execute 'create index if not exists sales_documents_sent_at_idx on public.sales_documents (sent_at desc)';
    execute 'create index if not exists sales_documents_last_emailed_at_idx on public.sales_documents (last_emailed_at desc)';
    execute 'create index if not exists sales_documents_last_printed_at_idx on public.sales_documents (last_printed_at desc)';
  end if;
end
$$;

create index if not exists invoices_sent_at_idx
  on public.invoices (sent_at desc);
create index if not exists invoices_last_emailed_at_idx
  on public.invoices (last_emailed_at desc);
create index if not exists invoices_last_printed_at_idx
  on public.invoices (last_printed_at desc);

create index if not exists document_delivery_logs_tenant_document_idx
  on public.document_delivery_logs (tenant_id, sales_document_id, created_at desc);
create index if not exists document_delivery_logs_tenant_type_idx
  on public.document_delivery_logs (tenant_id, delivery_type, status, created_at desc);
create index if not exists document_delivery_logs_legacy_document_idx
  on public.document_delivery_logs (tenant_id, document_type, document_id, created_at desc);
create index if not exists document_delivery_logs_legacy_channel_idx
  on public.document_delivery_logs (tenant_id, channel, status, created_at desc);

create table if not exists public.email_templates (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  template_key text not null,
  locale text not null check (locale in ('en', 'de', 'fr')),
  subject text not null,
  body text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, template_key, locale)
);

alter table public.document_delivery_logs enable row level security;
alter table public.email_templates enable row level security;

drop trigger if exists touch_email_templates_updated_at on public.email_templates;
create trigger touch_email_templates_updated_at
before update on public.email_templates
for each row
execute function public.touch_updated_at();

drop policy if exists tenant_members_can_select_document_delivery_logs on public.document_delivery_logs;
create policy tenant_members_can_select_document_delivery_logs
on public.document_delivery_logs
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_staff_can_manage_document_delivery_logs on public.document_delivery_logs;
create policy tenant_staff_can_manage_document_delivery_logs
on public.document_delivery_logs
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager', 'staff']::public.app_role[]));

drop policy if exists tenant_members_can_select_email_templates on public.email_templates;
create policy tenant_members_can_select_email_templates
on public.email_templates
for select
to authenticated
using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_admins_can_manage_email_templates on public.email_templates;
create policy tenant_admins_can_manage_email_templates
on public.email_templates
for all
to authenticated
using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));
