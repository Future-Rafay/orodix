-- The live tenant_subscriptions table drifted from 003_invoicing_transactions.sql: it has
-- subscription_plan_id/starts_at (NOT NULL, no default) and lacks monthly_invoice_quota and
-- current_period_start. onboard_new_tenant and the app code (invoice quota, subscription pages)
-- use the 003 shape, so workspace creation fails. Additive only: no column or row is dropped.

alter table public.tenant_subscriptions
  add column if not exists monthly_invoice_quota integer not null default 250,
  add column if not exists current_period_start date not null default date_trunc('month', timezone('utc', now()))::date,
  add column if not exists status text not null default 'active';

-- Keep the drifted columns, but stop them blocking inserts that do not know about plans yet.
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'tenant_subscriptions' and column_name = 'subscription_plan_id') then
    alter table public.tenant_subscriptions alter column subscription_plan_id drop not null;
  end if;

  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'tenant_subscriptions' and column_name = 'starts_at') then
    alter table public.tenant_subscriptions alter column starts_at set default timezone('utc', now());
  end if;
end
$$;

alter table public.tenant_subscriptions alter column status set default 'active';

-- Tenants created before this fix have no subscription row; give them the default quota.
insert into public.tenant_subscriptions (tenant_id)
select t.id
from public.tenants t
where not exists (select 1 from public.tenant_subscriptions ts where ts.tenant_id = t.id);
