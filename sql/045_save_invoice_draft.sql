-- Audit 2026-12-04, open item: saving a draft invoice was three separate writes from the app (header,
-- new lines, delete old lines). A failure between them could leave new totals on the header with the
-- old lines, or both sets of lines; creating a draft could leave a header with no lines.
-- This function does the whole save in one transaction. It locks the invoice and refuses anything
-- that is no longer a draft. Totals are computed on the server before the call, never by the browser.
-- Called only by the server (service role) after it has checked the user's permission.

create or replace function public.save_invoice_draft(
  p_tenant_id uuid,
  p_actor_id uuid,
  p_invoice_id uuid,
  p_header jsonb,
  p_lines jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_invoice_id uuid := p_invoice_id;
  h public.invoices;
begin
  if not public.actor_has_tenant_role(p_tenant_id, p_actor_id, array['owner', 'admin', 'manager']::public.app_role[]) then
    raise exception 'forbidden';
  end if;

  h := jsonb_populate_record(null::public.invoices, p_header);

  if v_invoice_id is null then
    insert into public.invoices (
      tenant_id, branch_id, customer_id, payment_terms_id, sales_channel, issue_date, due_date,
      document_locale, locale_code, reference_number, customer_note, internal_note, currency_code,
      subtotal_amount, line_discount_amount_total, invoice_discount_amount, invoice_discount_type,
      invoice_discount_value, discount_amount, tax_amount, total_amount, balance_amount
    )
    values (
      p_tenant_id, h.branch_id, h.customer_id, h.payment_terms_id, h.sales_channel, h.issue_date, h.due_date,
      h.document_locale, h.locale_code, h.reference_number, h.customer_note, h.internal_note, coalesce(h.currency_code, 'CHF'),
      h.subtotal_amount, h.line_discount_amount_total, h.invoice_discount_amount, h.invoice_discount_type,
      coalesce(h.invoice_discount_value, 0), h.discount_amount, h.tax_amount, h.total_amount, h.balance_amount
    )
    returning id into v_invoice_id;
  else
    select status into v_status
    from public.invoices
    where id = v_invoice_id and tenant_id = p_tenant_id
    for update;

    if v_status is null then
      raise exception 'invoice-not-found';
    end if;
    if v_status <> 'draft' then
      raise exception 'issued-readonly';
    end if;

    update public.invoices set
      branch_id = h.branch_id,
      customer_id = h.customer_id,
      payment_terms_id = h.payment_terms_id,
      sales_channel = h.sales_channel,
      issue_date = h.issue_date,
      due_date = h.due_date,
      document_locale = h.document_locale,
      locale_code = h.locale_code,
      reference_number = h.reference_number,
      customer_note = h.customer_note,
      internal_note = h.internal_note,
      currency_code = coalesce(h.currency_code, 'CHF'),
      subtotal_amount = h.subtotal_amount,
      line_discount_amount_total = h.line_discount_amount_total,
      invoice_discount_amount = h.invoice_discount_amount,
      invoice_discount_type = h.invoice_discount_type,
      invoice_discount_value = coalesce(h.invoice_discount_value, 0),
      discount_amount = h.discount_amount,
      tax_amount = h.tax_amount,
      total_amount = h.total_amount,
      balance_amount = h.balance_amount,
      updated_at = timezone('utc', now())
    where id = v_invoice_id;

    delete from public.invoice_lines where invoice_id = v_invoice_id and tenant_id = p_tenant_id;
  end if;

  insert into public.invoice_lines (
    tenant_id, invoice_id, sort_order, line_no, line_type, item_id, description, quantity, unit_snapshot,
    unit_price, discount_type, discount_value, tax_profile_id, tax_rate, line_subtotal, line_discount_amount,
    line_tax_amount, line_total, source_inventory_location_id, metadata
  )
  select
    p_tenant_id, v_invoice_id, line.sort_order, line.line_no, coalesce(line.line_type, 'item'), line.item_id,
    line.description, line.quantity, line.unit_snapshot, line.unit_price, coalesce(line.discount_type, 'percent'),
    coalesce(line.discount_value, 0), line.tax_profile_id, coalesce(line.tax_rate, 0), coalesce(line.line_subtotal, 0),
    coalesce(line.line_discount_amount, 0), coalesce(line.line_tax_amount, 0), coalesce(line.line_total, 0),
    line.source_inventory_location_id, coalesce(line.metadata, '{}'::jsonb)
  from jsonb_populate_recordset(null::public.invoice_lines, coalesce(p_lines, '[]'::jsonb)) as line;

  return v_invoice_id;
end;
$$;

revoke execute on function public.save_invoice_draft(uuid, uuid, uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_invoice_draft(uuid, uuid, uuid, jsonb, jsonb) to service_role;
