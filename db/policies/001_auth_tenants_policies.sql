create policy "tenant members can read their tenant"
on public.tenants
for select
to authenticated
using (public.is_tenant_member(id));

create policy "tenant members can read memberships in their tenant"
on public.tenant_memberships
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy "tenant members can read branches in their tenant"
on public.branches
for select
to authenticated
using (public.is_tenant_member(tenant_id));
