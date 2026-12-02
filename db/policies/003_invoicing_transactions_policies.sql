create policy "tenant members can read subscriptions"
on public.tenant_subscriptions
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy "tenant members can read usage counters"
on public.subscription_usage_counters
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy "tenant members can read document sequences"
on public.document_sequences
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy "tenant members can read reminder settings"
on public.reminder_settings
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy "tenant members can manage reminder settings"
on public.reminder_settings
for all
to authenticated
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

create policy "tenant members can manage invoices"
on public.invoices
for all
to authenticated
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

create policy "tenant members can manage invoice lines"
on public.invoice_lines
for all
to authenticated
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id));

create policy "tenant members can read invoice status history"
on public.invoice_status_history
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy "tenant members can read payments"
on public.invoice_payments
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy "tenant members can read reminders"
on public.reminder_logs
for select
to authenticated
using (public.is_tenant_member(tenant_id));

create policy "tenant members can read inventory movements"
on public.inventory_movements
for select
to authenticated
using (public.is_tenant_member(tenant_id));
