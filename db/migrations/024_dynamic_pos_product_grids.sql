alter table public.catalog_items
  add column if not exists is_pos_favorite boolean not null default false,
  add column if not exists is_daily_special boolean not null default false,
  add column if not exists requires_weight_prompt boolean not null default false,
  add column if not exists pos_variant_options jsonb,
  add column if not exists pos_bundle_config jsonb;

create index if not exists catalog_items_pos_dynamic_idx
  on public.catalog_items (tenant_id, allow_sales_pos, is_active, category_id, subcategory_id);

create index if not exists catalog_items_pos_favorites_idx
  on public.catalog_items (tenant_id, is_pos_favorite)
  where is_pos_favorite = true;

create index if not exists catalog_items_pos_daily_specials_idx
  on public.catalog_items (tenant_id, is_daily_special)
  where is_daily_special = true;
