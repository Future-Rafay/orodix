create or replace function public.onboard_new_tenant(
  p_user_id uuid,
  p_company_name text,
  p_slug text,
  p_default_locale text
)
returns table (tenant_id uuid, branch_id uuid)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_tenant_id uuid;
  v_branch_id uuid;
begin
  select tm.tenant_id
  into v_tenant_id
  from public.tenant_memberships tm
  where tm.user_id = p_user_id
  order by tm.created_at asc
  limit 1;

  if v_tenant_id is null then
    insert into public.tenants (name, slug, default_locale, created_by)
    values (p_company_name, p_slug, p_default_locale, p_user_id)
    returning id into v_tenant_id;

    insert into public.tenant_memberships (tenant_id, user_id, role)
    values (v_tenant_id, p_user_id, 'owner')
    on conflict (tenant_id, user_id) do nothing;

    insert into public.tax_profiles (tenant_id, name, rate_percent, code, is_default)
    values (v_tenant_id, 'Standard VAT', 8.10, 'standard-vat', true);

    insert into public.payment_terms (tenant_id, name, days_due, description, is_default)
    values (v_tenant_id, 'Due on receipt', 0, 'Payment is due on receipt.', true);

    insert into public.customer_groups (tenant_id, name)
    values (v_tenant_id, 'Standard');

    insert into public.tenant_subscriptions (tenant_id, monthly_invoice_quota)
    values (v_tenant_id, 250);

    insert into public.document_sequences (tenant_id, sequence_key, prefix, next_number)
    values (v_tenant_id, 'invoice', 'INV', 1);

    insert into public.reminder_settings (tenant_id, default_fee, interval_days)
    values (v_tenant_id, 0, 7);
  end if;

  insert into public.branches (tenant_id, code, name, is_default, created_by)
  values (v_tenant_id, 'MAIN', 'Main Branch', true, p_user_id)
  on conflict (tenant_id, code)
  do update set is_default = true
  returning id into v_branch_id;

  return query
  select v_tenant_id as tenant_id, v_branch_id as branch_id;
end;
$$;
