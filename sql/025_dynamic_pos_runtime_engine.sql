alter table public.catalog_items
  add column if not exists show_in_pos boolean not null default true,
  add column if not exists is_pos_pinned boolean not null default false,
  add column if not exists pos_sort_order integer;

create index if not exists idx_catalog_items_pos_visible_category
  on public.catalog_items (tenant_id, category_id, show_in_pos, is_active, allow_sales_pos);

create index if not exists idx_catalog_items_pos_visible_subcategory
  on public.catalog_items (tenant_id, subcategory_id, show_in_pos, is_active, allow_sales_pos);

create index if not exists idx_catalog_items_pos_runtime_sort
  on public.catalog_items (
    tenant_id,
    show_in_pos,
    is_pos_pinned desc,
    is_pos_favorite desc,
    is_daily_special desc,
    pos_sort_order,
    sku
  );
