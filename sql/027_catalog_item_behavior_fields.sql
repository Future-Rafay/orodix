alter table public.catalog_items
  add column if not exists show_in_pos boolean not null default true,
  add column if not exists is_pos_favorite boolean not null default false,
  add column if not exists is_daily_special boolean not null default false,
  add column if not exists prompt_quantity boolean not null default false,
  add column if not exists prompt_note boolean not null default false,
  add column if not exists is_weighted_item boolean not null default false,
  add column if not exists requires_serial_number boolean not null default false,
  add column if not exists requires_imei boolean not null default false,
  add column if not exists requires_batch_number boolean not null default false,
  add column if not exists requires_expiry_date boolean not null default false,
  add column if not exists requires_kitchen boolean not null default false,
  add column if not exists requires_modifier_selection boolean not null default false,
  add column if not exists has_warranty boolean not null default false,
  add column if not exists warranty_months integer,
  add column if not exists age_restricted boolean not null default false,
  add column if not exists minimum_age integer,
  add column if not exists preparation_time_minutes integer,
  add column if not exists kitchen_station text,
  add column if not exists available_from_time time,
  add column if not exists available_to_time time;

alter table public.catalog_items
  drop constraint if exists catalog_items_warranty_months_nonnegative,
  add constraint catalog_items_warranty_months_nonnegative
    check (warranty_months is null or warranty_months >= 0),
  drop constraint if exists catalog_items_minimum_age_nonnegative,
  add constraint catalog_items_minimum_age_nonnegative
    check (minimum_age is null or minimum_age >= 0),
  drop constraint if exists catalog_items_preparation_time_nonnegative,
  add constraint catalog_items_preparation_time_nonnegative
    check (preparation_time_minutes is null or preparation_time_minutes >= 0);

create index if not exists idx_catalog_items_pos_behavior_flags
  on public.catalog_items (
    tenant_id,
    show_in_pos,
    is_pos_favorite,
    is_daily_special,
    is_weighted_item,
    requires_serial_number,
    requires_kitchen
  );
