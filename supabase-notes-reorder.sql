alter table public.orders add column if not exists notes text;
alter table public.orders add column if not exists print_selection jsonb;

-- Catatan tidak boleh lebih dari 300 huruf
alter table public.orders drop constraint if exists orders_notes_length_check;
alter table public.orders add constraint orders_notes_length_check
  check (notes is null or char_length(notes) <= 300);
