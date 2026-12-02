create policy "tenant members can read tax profiles"
on public.tax_profiles
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy "tenant members can manage tax profiles"
on public.tax_profiles
for all
to authenticated
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

create policy "tenant members can read payment terms"
on public.payment_terms
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy "tenant members can manage payment terms"
on public.payment_terms
for all
to authenticated
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

create policy "tenant members can read customer groups"
on public.customer_groups
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy "tenant members can manage customer groups"
on public.customer_groups
for all
to authenticated
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

create policy "tenant members can manage categories"
on public.catalog_categories
for all
to authenticated
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

create policy "tenant members can manage items"
on public.catalog_items
for all
to authenticated
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

create policy "tenant members can manage customers"
on public.customers
for all
to authenticated
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

create policy "tenant members can manage customer specific prices"
on public.customer_item_prices
for all
to authenticated
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

create policy "tenant members can manage customer group prices"
on public.customer_group_item_prices
for all
to authenticated
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

create policy "tenant members can manage discount rules"
on public.discount_rules
for all
to authenticated
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

create policy "tenant members can upload product media"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'product-media'
  and public.is_tenant_member((storage.foldername(name))[1]::uuid)
);

create policy "tenant members can view product media"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'product-media'
  and public.is_tenant_member((storage.foldername(name))[1]::uuid)
);

create policy "tenant members can update product media"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'product-media'
  and public.is_tenant_member((storage.foldername(name))[1]::uuid)
)
with check (
  bucket_id = 'product-media'
  and public.is_tenant_member((storage.foldername(name))[1]::uuid)
);
