-- POS sales, web orders, overdue status and the receivables report used the UTC date. Zurich is 1-2 hours ahead,
-- so a sale at 00:30 on 1 January was dated 31 December (last year's VAT period). Dates now use the tenant's
-- time zone (tenants.timezone, default Europe/Zurich).

create or replace function public.tenant_today(p_tenant_id uuid)
returns date
language sql
stable
security definer
set search_path = public
as $$
  select (now() at time zone coalesce((select t.timezone from public.tenants t where t.id = p_tenant_id), 'Europe/Zurich'))::date;
$$;

-- Edits only the date expression inside the live bodies (production's bodies differ from the repo files).
do $$
declare
  fn record;
  definition text;
  rewritten text;
begin
  for fn in
    select p.oid, p.proname
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('complete_pos_sale', 'create_ecommerce_order', 'get_receivables_report', 'calculate_invoice_status')
  loop
    definition := pg_get_functiondef(fn.oid);
    rewritten := replace(
      definition,
      'timezone(''utc'', now())::date',
      case when fn.proname = 'calculate_invoice_status' then 'public.tenant_today(null)' else 'public.tenant_today(p_tenant_id)' end
    );
    if rewritten <> definition then
      execute rewritten;
    elsif position('public.tenant_today(' in definition) = 0 then
      raise exception 'UTC date expression not found in %', fn.proname;
    end if;
  end loop;
end
$$;
