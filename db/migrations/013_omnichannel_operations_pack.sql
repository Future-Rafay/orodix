create table if not exists public.fulfillments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  sales_document_id uuid not null references public.invoices(id) on delete cascade,
  channel text not null check (channel in ('invoice','pos','ecommerce')),
  source_branch_id uuid references public.branches(id) on delete set null,
  source_location_id uuid references public.inventory_locations(id) on delete set null,
  fulfillment_method text not null check (fulfillment_method in ('immediate_handover','pickup','shipment','local_delivery','manual_issue')),
  status text not null check (status in ('unfulfilled','allocated','picking','packed','ready_for_pickup','shipped','delivered','completed','canceled','partially_fulfilled')),
  assigned_to uuid references auth.users(id) on delete set null,
  scheduled_at timestamptz,
  completed_at timestamptz,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.fulfillment_lines (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  fulfillment_id uuid not null references public.fulfillments(id) on delete cascade,
  sales_document_line_id uuid not null references public.invoice_lines(id) on delete cascade,
  item_id uuid not null references public.catalog_items(id) on delete restrict,
  quantity_requested numeric(14,3) not null,
  quantity_allocated numeric(14,3) not null default 0,
  quantity_fulfilled numeric(14,3) not null default 0,
  quantity_canceled numeric(14,3) not null default 0,
  source_branch_id uuid references public.branches(id) on delete set null,
  source_location_id uuid references public.inventory_locations(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.inventory_reservations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  item_id uuid not null references public.catalog_items(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete cascade,
  location_id uuid references public.inventory_locations(id) on delete set null,
  source_document_id uuid references public.invoices(id) on delete set null,
  source_document_line_id uuid references public.invoice_lines(id) on delete set null,
  source_type text not null,
  reserved_quantity numeric(14,3) not null,
  fulfilled_quantity numeric(14,3) not null default 0,
  released_quantity numeric(14,3) not null default 0,
  status text not null check (status in ('active','partially_fulfilled','fulfilled','released','expired','canceled')),
  expires_at timestamptz,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.inventory_allocations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  reservation_id uuid references public.inventory_reservations(id) on delete set null,
  fulfillment_line_id uuid references public.fulfillment_lines(id) on delete set null,
  item_id uuid not null references public.catalog_items(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete cascade,
  location_id uuid not null references public.inventory_locations(id) on delete cascade,
  allocated_quantity numeric(14,3) not null,
  status text not null check (status in ('allocated','partially_picked','picked','released','consumed')),
  allocated_at timestamptz not null default timezone('utc', now()),
  released_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.inventory_transfers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  from_branch_id uuid not null references public.branches(id) on delete cascade,
  from_location_id uuid references public.inventory_locations(id) on delete set null,
  to_branch_id uuid not null references public.branches(id) on delete cascade,
  to_location_id uuid references public.inventory_locations(id) on delete set null,
  status text not null check (status in ('draft','requested','approved','picking','in_transit','partially_received','completed','canceled')),
  requested_by uuid references auth.users(id) on delete set null,
  approved_by uuid references auth.users(id) on delete set null,
  shipped_at timestamptz,
  received_at timestamptz,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.inventory_transfer_lines (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  transfer_id uuid not null references public.inventory_transfers(id) on delete cascade,
  item_id uuid not null references public.catalog_items(id) on delete restrict,
  quantity_requested numeric(14,3) not null,
  quantity_sent numeric(14,3) not null default 0,
  quantity_received numeric(14,3) not null default 0,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.returns (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  source_sales_document_id uuid not null references public.invoices(id) on delete cascade,
  source_channel text not null check (source_channel in ('invoice','pos','ecommerce')),
  branch_id uuid references public.branches(id) on delete set null,
  return_method text not null check (return_method in ('refund_only','restock_and_refund','exchange','store_credit')),
  status text not null check (status in ('requested','approved','received','inspected','completed','rejected','canceled')),
  reason_code text,
  created_by uuid references auth.users(id) on delete set null,
  approved_by uuid references auth.users(id) on delete set null,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.return_lines (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  return_id uuid not null references public.returns(id) on delete cascade,
  source_sales_document_line_id uuid references public.invoice_lines(id) on delete set null,
  item_id uuid not null references public.catalog_items(id) on delete restrict,
  quantity_returned numeric(14,3) not null,
  quantity_restocked numeric(14,3) not null default 0,
  refund_amount numeric(14,2) not null default 0,
  restock_condition text not null check (restock_condition in ('sellable','damaged','open_box','quarantine')),
  reason_code text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.approval_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  request_type text not null,
  source_entity_type text not null,
  source_entity_id uuid,
  requested_by uuid references auth.users(id) on delete set null,
  requested_at timestamptz not null default timezone('utc', now()),
  status text not null check (status in ('pending','approved','rejected','expired','canceled')),
  approved_by uuid references auth.users(id) on delete set null,
  decision_at timestamptz,
  reason text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  code text,
  name text not null,
  channel_scope jsonb not null default '["ecommerce"]'::jsonb,
  priority integer not null default 100,
  exclusivity_mode text not null default 'combinable' check (exclusivity_mode in ('combinable','exclusive')),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.coupon_codes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  promotion_id uuid not null references public.promotions(id) on delete cascade,
  code text not null,
  usage_limit integer,
  per_customer_limit integer,
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, code)
);

create table if not exists public.promotion_redemptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  promotion_id uuid references public.promotions(id) on delete set null,
  coupon_code_id uuid references public.coupon_codes(id) on delete set null,
  sales_document_id uuid references public.invoices(id) on delete set null,
  customer_id uuid references public.customers(id) on delete set null,
  discount_amount numeric(14,2) not null default 0,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.notification_templates (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  event_key text not null,
  locale text not null,
  channel text not null check (channel in ('email','internal','sms','webhook')),
  subject text,
  body text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, event_key, locale, channel)
);

create table if not exists public.notification_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  event_key text not null,
  entity_type text,
  entity_id uuid,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  notification_event_id uuid not null references public.notification_events(id) on delete cascade,
  channel text not null check (channel in ('email','internal','sms','webhook')),
  recipient text,
  status text not null check (status in ('pending','sent','failed','canceled')),
  provider_reference text,
  error_message text,
  sent_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists fulfillments_tenant_id_idx on public.fulfillments (tenant_id);
create index if not exists inventory_reservations_tenant_item_idx on public.inventory_reservations (tenant_id, item_id, branch_id);
create index if not exists inventory_allocations_tenant_item_idx on public.inventory_allocations (tenant_id, item_id, branch_id, location_id);
create index if not exists inventory_transfers_tenant_id_idx on public.inventory_transfers (tenant_id, created_at desc);
create index if not exists returns_tenant_id_idx on public.returns (tenant_id, created_at desc);
create index if not exists promotions_tenant_id_idx on public.promotions (tenant_id, is_active, priority);
create index if not exists notification_events_tenant_id_idx on public.notification_events (tenant_id, created_at desc);
create index if not exists notification_deliveries_tenant_id_idx on public.notification_deliveries (tenant_id, status, created_at desc);

alter table public.fulfillments enable row level security;
alter table public.fulfillment_lines enable row level security;
alter table public.inventory_reservations enable row level security;
alter table public.inventory_allocations enable row level security;
alter table public.inventory_transfers enable row level security;
alter table public.inventory_transfer_lines enable row level security;
alter table public.returns enable row level security;
alter table public.return_lines enable row level security;
alter table public.approval_requests enable row level security;
alter table public.promotions enable row level security;
alter table public.coupon_codes enable row level security;
alter table public.promotion_redemptions enable row level security;
alter table public.notification_templates enable row level security;
alter table public.notification_events enable row level security;
alter table public.notification_deliveries enable row level security;

drop trigger if exists touch_fulfillments_updated_at on public.fulfillments;
create trigger touch_fulfillments_updated_at before update on public.fulfillments for each row execute function public.touch_updated_at();
drop trigger if exists touch_fulfillment_lines_updated_at on public.fulfillment_lines;
create trigger touch_fulfillment_lines_updated_at before update on public.fulfillment_lines for each row execute function public.touch_updated_at();
drop trigger if exists touch_inventory_reservations_updated_at on public.inventory_reservations;
create trigger touch_inventory_reservations_updated_at before update on public.inventory_reservations for each row execute function public.touch_updated_at();
drop trigger if exists touch_inventory_allocations_updated_at on public.inventory_allocations;
create trigger touch_inventory_allocations_updated_at before update on public.inventory_allocations for each row execute function public.touch_updated_at();
drop trigger if exists touch_inventory_transfers_updated_at on public.inventory_transfers;
create trigger touch_inventory_transfers_updated_at before update on public.inventory_transfers for each row execute function public.touch_updated_at();
drop trigger if exists touch_inventory_transfer_lines_updated_at on public.inventory_transfer_lines;
create trigger touch_inventory_transfer_lines_updated_at before update on public.inventory_transfer_lines for each row execute function public.touch_updated_at();
drop trigger if exists touch_returns_updated_at on public.returns;
create trigger touch_returns_updated_at before update on public.returns for each row execute function public.touch_updated_at();
drop trigger if exists touch_return_lines_updated_at on public.return_lines;
create trigger touch_return_lines_updated_at before update on public.return_lines for each row execute function public.touch_updated_at();
drop trigger if exists touch_approval_requests_updated_at on public.approval_requests;
create trigger touch_approval_requests_updated_at before update on public.approval_requests for each row execute function public.touch_updated_at();
drop trigger if exists touch_promotions_updated_at on public.promotions;
create trigger touch_promotions_updated_at before update on public.promotions for each row execute function public.touch_updated_at();
drop trigger if exists touch_coupon_codes_updated_at on public.coupon_codes;
create trigger touch_coupon_codes_updated_at before update on public.coupon_codes for each row execute function public.touch_updated_at();
drop trigger if exists touch_notification_templates_updated_at on public.notification_templates;
create trigger touch_notification_templates_updated_at before update on public.notification_templates for each row execute function public.touch_updated_at();
drop trigger if exists touch_notification_deliveries_updated_at on public.notification_deliveries;
create trigger touch_notification_deliveries_updated_at before update on public.notification_deliveries for each row execute function public.touch_updated_at();

drop policy if exists tenant_members_can_select_fulfillments on public.fulfillments;
create policy tenant_members_can_select_fulfillments on public.fulfillments for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_fulfillments on public.fulfillments;
create policy tenant_managers_can_manage_fulfillments on public.fulfillments for all to authenticated using (public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[])) with check (public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[]));

drop policy if exists tenant_members_can_select_fulfillment_lines on public.fulfillment_lines;
create policy tenant_members_can_select_fulfillment_lines on public.fulfillment_lines for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_fulfillment_lines on public.fulfillment_lines;
create policy tenant_managers_can_manage_fulfillment_lines on public.fulfillment_lines for all to authenticated using (public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[])) with check (public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[]));

drop policy if exists tenant_members_can_select_inventory_reservations on public.inventory_reservations;
create policy tenant_members_can_select_inventory_reservations on public.inventory_reservations for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_inventory_reservations on public.inventory_reservations;
create policy tenant_managers_can_manage_inventory_reservations on public.inventory_reservations for all to authenticated using (public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[])) with check (public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[]));

drop policy if exists tenant_members_can_select_inventory_allocations on public.inventory_allocations;
create policy tenant_members_can_select_inventory_allocations on public.inventory_allocations for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_inventory_allocations on public.inventory_allocations;
create policy tenant_managers_can_manage_inventory_allocations on public.inventory_allocations for all to authenticated using (public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[])) with check (public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[]));

drop policy if exists tenant_members_can_select_inventory_transfers on public.inventory_transfers;
create policy tenant_members_can_select_inventory_transfers on public.inventory_transfers for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_inventory_transfers on public.inventory_transfers;
create policy tenant_managers_can_manage_inventory_transfers on public.inventory_transfers for all to authenticated using (public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[])) with check (public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[]));

drop policy if exists tenant_members_can_select_inventory_transfer_lines on public.inventory_transfer_lines;
create policy tenant_members_can_select_inventory_transfer_lines on public.inventory_transfer_lines for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_inventory_transfer_lines on public.inventory_transfer_lines;
create policy tenant_managers_can_manage_inventory_transfer_lines on public.inventory_transfer_lines for all to authenticated using (public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[])) with check (public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[]));

drop policy if exists tenant_members_can_select_returns on public.returns;
create policy tenant_members_can_select_returns on public.returns for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_returns on public.returns;
create policy tenant_managers_can_manage_returns on public.returns for all to authenticated using (public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[])) with check (public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[]));

drop policy if exists tenant_members_can_select_return_lines on public.return_lines;
create policy tenant_members_can_select_return_lines on public.return_lines for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_return_lines on public.return_lines;
create policy tenant_managers_can_manage_return_lines on public.return_lines for all to authenticated using (public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[])) with check (public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[]));

drop policy if exists tenant_members_can_select_approval_requests on public.approval_requests;
create policy tenant_members_can_select_approval_requests on public.approval_requests for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_approval_requests on public.approval_requests;
create policy tenant_managers_can_manage_approval_requests on public.approval_requests for all to authenticated using (public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[])) with check (public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[]));

drop policy if exists tenant_members_can_select_promotions on public.promotions;
create policy tenant_members_can_select_promotions on public.promotions for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_promotions on public.promotions;
create policy tenant_managers_can_manage_promotions on public.promotions for all to authenticated using (public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[])) with check (public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[]));

drop policy if exists tenant_members_can_select_coupon_codes on public.coupon_codes;
create policy tenant_members_can_select_coupon_codes on public.coupon_codes for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_coupon_codes on public.coupon_codes;
create policy tenant_managers_can_manage_coupon_codes on public.coupon_codes for all to authenticated using (public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[])) with check (public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[]));

drop policy if exists tenant_members_can_select_promotion_redemptions on public.promotion_redemptions;
create policy tenant_members_can_select_promotion_redemptions on public.promotion_redemptions for select to authenticated using (public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_promotion_redemptions on public.promotion_redemptions;
create policy tenant_managers_can_manage_promotion_redemptions on public.promotion_redemptions for all to authenticated using (public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[])) with check (public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[]));

drop policy if exists tenant_members_can_select_notification_templates on public.notification_templates;
create policy tenant_members_can_select_notification_templates on public.notification_templates for select to authenticated using (tenant_id is null or public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_notification_templates on public.notification_templates;
create policy tenant_managers_can_manage_notification_templates on public.notification_templates for all to authenticated using (tenant_id is not null and public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[])) with check (tenant_id is not null and public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[]));

drop policy if exists tenant_members_can_select_notification_events on public.notification_events;
create policy tenant_members_can_select_notification_events on public.notification_events for select to authenticated using (tenant_id is null or public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_notification_events on public.notification_events;
create policy tenant_managers_can_manage_notification_events on public.notification_events for all to authenticated using (tenant_id is not null and public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[])) with check (tenant_id is not null and public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[]));

drop policy if exists tenant_members_can_select_notification_deliveries on public.notification_deliveries;
create policy tenant_members_can_select_notification_deliveries on public.notification_deliveries for select to authenticated using (tenant_id is null or public.is_tenant_member(tenant_id));
drop policy if exists tenant_managers_can_manage_notification_deliveries on public.notification_deliveries;
create policy tenant_managers_can_manage_notification_deliveries on public.notification_deliveries for all to authenticated using (tenant_id is not null and public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[])) with check (tenant_id is not null and public.has_any_tenant_role(tenant_id, array['owner','admin','manager','staff']::public.app_role[]));

create or replace function public.get_available_to_sell(
  p_tenant_id uuid,
  p_branch_id uuid default null
)
returns table (
  item_id uuid,
  branch_id uuid,
  quantity_on_hand numeric,
  quantity_reserved numeric,
  quantity_available_to_sell numeric
)
language sql
security definer
set search_path = public
as $$
  with stock as (
    select
      movement.item_id,
      movement.branch_id,
      coalesce(sum(movement.quantity_delta), 0)::numeric as quantity_on_hand
    from public.inventory_movements movement
    where movement.tenant_id = p_tenant_id
      and (p_branch_id is null or movement.branch_id = p_branch_id)
    group by movement.item_id, movement.branch_id
  ),
  reservations as (
    select
      reservation.item_id,
      reservation.branch_id,
      coalesce(sum(reservation.reserved_quantity - reservation.fulfilled_quantity - reservation.released_quantity), 0)::numeric as quantity_reserved
    from public.inventory_reservations reservation
    where reservation.tenant_id = p_tenant_id
      and reservation.status in ('active','partially_fulfilled')
      and (p_branch_id is null or reservation.branch_id = p_branch_id)
    group by reservation.item_id, reservation.branch_id
  )
  select
    coalesce(stock.item_id, reservations.item_id) as item_id,
    coalesce(stock.branch_id, reservations.branch_id) as branch_id,
    coalesce(stock.quantity_on_hand, 0) as quantity_on_hand,
    coalesce(reservations.quantity_reserved, 0) as quantity_reserved,
    coalesce(stock.quantity_on_hand, 0) - coalesce(reservations.quantity_reserved, 0) as quantity_available_to_sell
  from stock
  full outer join reservations
    on reservations.item_id = stock.item_id
   and reservations.branch_id = stock.branch_id;
$$;
