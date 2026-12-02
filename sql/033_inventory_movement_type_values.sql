-- Production's inventory_movement_type enum predates the labels the app and its functions write
-- (post_inventory_adjustment uses adjustment_in/out, POS returns use return_restock).
-- Run on its own: a new enum label cannot be used in the transaction that adds it.
alter type public.inventory_movement_type add value if not exists 'adjustment_in';
alter type public.inventory_movement_type add value if not exists 'adjustment_out';
alter type public.inventory_movement_type add value if not exists 'return_restock';
