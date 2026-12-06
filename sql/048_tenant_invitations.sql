-- Team invitations: an owner or admin invites a person by email with a role; the person accepts with a one-time link.
-- Only a SHA-256 hash of the link token is stored. The table is read and written only by server actions with the
-- service-role client (after requireTenantRole), so RLS is on with no policies and anon/authenticated have no grants.
--
-- Also: is_tenant_member / has_tenant_role / has_any_tenant_role ignored tenant_memberships.is_active, so a
-- deactivated member kept full RLS access from the browser. Their live bodies are edited in place to require it.

create table if not exists public.tenant_invitations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  email text not null check (email = lower(email) and position('@' in email) > 1),
  role text not null check (role in ('admin', 'manager', 'staff')),
  locale text not null default 'en' check (locale in ('en', 'de', 'fr')),
  token_hash text not null unique,
  invited_by uuid not null references auth.users (id) on delete restrict,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists tenant_invitations_tenant_id_idx on public.tenant_invitations (tenant_id);
create index if not exists tenant_invitations_invited_by_idx on public.tenant_invitations (invited_by);
create index if not exists tenant_invitations_accepted_by_idx on public.tenant_invitations (accepted_by);
-- One open invitation per email and tenant; resending refreshes it instead of adding another.
create unique index if not exists tenant_invitations_one_open_per_email
  on public.tenant_invitations (tenant_id, email)
  where accepted_at is null and revoked_at is null;

alter table public.tenant_invitations enable row level security;
revoke all on public.tenant_invitations from public, anon, authenticated;
grant all on public.tenant_invitations to service_role;

do $$
declare
  fn_name text;
  fn_oid oid;
  definition text;
  rewritten text;
begin
  foreach fn_name in array array['is_tenant_member', 'has_tenant_role', 'has_any_tenant_role'] loop
    select p.oid into fn_oid
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname = fn_name;

    if fn_oid is null then
      raise exception 'Function public.% not found', fn_name;
    end if;

    definition := pg_get_functiondef(fn_oid);
    if position('is_active' in definition) > 0 then
      continue; -- already requires an active membership
    end if;

    -- Same signature, so existing grants stay; only the membership predicate changes.
    rewritten := regexp_replace(
      definition,
      '(\m\w+\.user_id\s*=\s*auth\.uid\(\))',
      '\1 and tm.is_active = true'
    );
    if rewritten = definition then
      raise exception 'Membership predicate not found in public.%', fn_name;
    end if;
    if position('public.tenant_memberships tm' in rewritten) = 0 then
      raise exception 'public.% does not alias tenant_memberships as tm', fn_name;
    end if;
    execute rewritten;
  end loop;
end
$$;
