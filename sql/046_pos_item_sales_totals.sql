-- Audit 2026-12-04, open item: the till counted "fast moving" items by downloading every POS sale line
-- the business ever had. Supabase returns at most 1,000 rows, so the counts were wrong past that,
-- and the download grows with every sale. This returns one total per item instead.
-- security invoker: it runs as the caller, so the normal row-level security on invoices and lines applies.

create or replace function public.pos_item_sales_totals(p_tenant_id uuid)
returns table (item_id uuid, quantity numeric)
language sql
stable
security invoker
set search_path = public
as $$
  select line.item_id, sum(line.quantity)
  from public.invoice_lines line
  join public.invoices invoice on invoice.id = line.invoice_id
  where line.tenant_id = p_tenant_id
    and invoice.tenant_id = p_tenant_id
    and invoice.sales_channel = 'pos'
    and line.item_id is not null
  group by line.item_id;
$$;

revoke execute on function public.pos_item_sales_totals(uuid) from public, anon;
grant execute on function public.pos_item_sales_totals(uuid) to authenticated, service_role;
