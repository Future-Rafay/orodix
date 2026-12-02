-- Email marketing: consent on customers, campaigns with en/de/fr content, and a per-recipient send log.
-- Additive only. Sending runs through server actions; RLS keeps every row inside its tenant.

-- Consent: only customers with marketing_consent_at set and marketing_opt_out_at null receive campaigns.
alter table public.customers
  add column if not exists marketing_consent_at timestamptz null,
  add column if not exists marketing_consent_source text null,
  add column if not exists marketing_opt_out_at timestamptz null;

create index if not exists customers_tenant_marketing_idx
  on public.customers (tenant_id, marketing_consent_at, marketing_opt_out_at);

create table if not exists public.marketing_campaigns (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  status text not null default 'draft' check (status in ('draft', 'sending', 'sent')),
  default_locale text not null default 'en' check (default_locale in ('en', 'de', 'fr')),
  audience jsonb not null default '{}'::jsonb,
  sent_at timestamptz null,
  created_by uuid null references auth.users (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.marketing_campaign_translations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  campaign_id uuid not null references public.marketing_campaigns (id) on delete cascade,
  locale text not null check (locale in ('en', 'de', 'fr')),
  subject text not null check (char_length(subject) between 1 and 200),
  body text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (campaign_id, locale)
);

create table if not exists public.marketing_campaign_recipients (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  campaign_id uuid not null references public.marketing_campaigns (id) on delete cascade,
  customer_id uuid null references public.customers (id) on delete set null,
  email text not null,
  name text null,
  locale text not null default 'en' check (locale in ('en', 'de', 'fr')),
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'cancelled')),
  provider_message_id text null,
  error text null,
  sent_at timestamptz null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (campaign_id, email)
);

create index if not exists marketing_campaigns_tenant_idx
  on public.marketing_campaigns (tenant_id, created_at desc);
create index if not exists marketing_campaign_translations_campaign_idx
  on public.marketing_campaign_translations (tenant_id, campaign_id);
create index if not exists marketing_campaign_recipients_campaign_status_idx
  on public.marketing_campaign_recipients (tenant_id, campaign_id, status);
create index if not exists marketing_campaign_recipients_customer_idx
  on public.marketing_campaign_recipients (customer_id);

alter table public.marketing_campaigns enable row level security;
alter table public.marketing_campaign_translations enable row level security;
alter table public.marketing_campaign_recipients enable row level security;

drop trigger if exists touch_marketing_campaigns_updated_at on public.marketing_campaigns;
create trigger touch_marketing_campaigns_updated_at before update on public.marketing_campaigns
  for each row execute function public.touch_updated_at();
drop trigger if exists touch_marketing_campaign_translations_updated_at on public.marketing_campaign_translations;
create trigger touch_marketing_campaign_translations_updated_at before update on public.marketing_campaign_translations
  for each row execute function public.touch_updated_at();
drop trigger if exists touch_marketing_campaign_recipients_updated_at on public.marketing_campaign_recipients;
create trigger touch_marketing_campaign_recipients_updated_at before update on public.marketing_campaign_recipients
  for each row execute function public.touch_updated_at();

-- Every member can see campaigns; only owner/admin/manager can create, edit or send them.
drop policy if exists tenant_members_can_select_marketing_campaigns on public.marketing_campaigns;
create policy tenant_members_can_select_marketing_campaigns on public.marketing_campaigns
  for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_marketing_campaigns on public.marketing_campaigns;
create policy tenant_managers_can_manage_marketing_campaigns on public.marketing_campaigns
  for all to authenticated
  using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
  with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

drop policy if exists tenant_members_can_select_marketing_campaign_translations on public.marketing_campaign_translations;
create policy tenant_members_can_select_marketing_campaign_translations on public.marketing_campaign_translations
  for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_marketing_campaign_translations on public.marketing_campaign_translations;
create policy tenant_managers_can_manage_marketing_campaign_translations on public.marketing_campaign_translations
  for all to authenticated
  using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
  with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));

drop policy if exists tenant_members_can_select_marketing_campaign_recipients on public.marketing_campaign_recipients;
create policy tenant_members_can_select_marketing_campaign_recipients on public.marketing_campaign_recipients
  for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_marketing_campaign_recipients on public.marketing_campaign_recipients;
create policy tenant_managers_can_manage_marketing_campaign_recipients on public.marketing_campaign_recipients
  for all to authenticated
  using (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]))
  with check (public.has_any_tenant_role(tenant_id, array['owner', 'admin', 'manager']::public.app_role[]));
