alter table public.customer_item_prices
  alter column fixed_price drop not null;

alter table public.customer_group_item_prices
  alter column fixed_price drop not null;
