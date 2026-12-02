-- Production's inventory_movements.movement_type is a legacy enum, while sql/003 defines it as text. Functions that
-- insert a computed value (e.g. post_inventory_adjustment's CASE expression) failed with "column movement_type is of
-- type inventory_movement_type but expression is of type text", so manual stock adjustments always failed.
-- Align the column with the repo. The enum type itself is left in place (unused).

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'inventory_movements' and column_name = 'movement_type' and data_type = 'USER-DEFINED'
  ) then
    alter table public.inventory_movements alter column movement_type type text using movement_type::text;
  end if;
end
$$;
