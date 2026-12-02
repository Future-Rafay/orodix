-- Membership checks now ignore deactivated members (is_active = false). Production already has this column;
-- this keeps a database built from sql/ in step with it.
alter table public.tenant_memberships add column if not exists is_active boolean not null default true;
