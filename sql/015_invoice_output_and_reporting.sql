alter table public.invoices
  add column if not exists last_emailed_at timestamptz null,
  add column if not exists last_printed_at timestamptz null;

create table if not exists public.document_delivery_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  document_type text not null check (document_type in ('invoice')),
  document_id uuid not null references public.invoices(id) on delete cascade,
  channel text not null check (channel in ('email','print','download')),
  status text not null check (status in ('pending','sent','failed')),
  recipient text,
  provider text,
  provider_reference text,
  error_message text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists invoices_last_emailed_at_idx
  on public.invoices (last_emailed_at desc);
create index if not exists invoices_last_printed_at_idx
  on public.invoices (last_printed_at desc);
create index if not exists document_delivery_logs_tenant_document_idx
  on public.document_delivery_logs (tenant_id, document_type, document_id, created_at desc);
create index if not exists document_delivery_logs_channel_idx
  on public.document_delivery_logs (tenant_id, channel, status, created_at desc);

alter table public.document_delivery_logs enable row level security;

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
using (public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[]))
with check (public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[]));
