alter table public.orders add column if not exists print_options text;
alter table public.orders add column if not exists unit_price integer;

-- Harga tidak boleh negatif
alter table public.orders drop constraint if exists orders_unit_price_check;
alter table public.orders add constraint orders_unit_price_check
  check (unit_price is null or unit_price >= 0);

