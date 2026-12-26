-- =====================================================================
-- FITUR TAMBAHAN KLIKPRINT
--   1. Nomor WhatsApp toko (tombol "Chat Toko")
--   2. Rating & ulasan pesanan (pelanggan memberi bintang setelah selesai)
-- Aman dijalankan berkali-kali (idempotent).
-- Jalankan di Supabase -> SQL Editor -> New query -> Run.
-- =====================================================================

-- ---------- 1. NOMOR WHATSAPP TOKO ----------
alter table public.shop_settings
  add column if not exists whatsapp text not null default '6285852167180';

alter table public.shop_settings drop constraint if exists shop_settings_whatsapp_check;
alter table public.shop_settings
  add constraint shop_settings_whatsapp_check check (whatsapp ~ '^[0-9]{9,15}$');

-- ---------- 2. RATING & ULASAN ----------
alter table public.orders add column if not exists rating smallint;
alter table public.orders add column if not exists review text;
alter table public.orders add column if not exists rated_at timestamptz;

alter table public.orders drop constraint if exists orders_rating_check;
alter table public.orders
  add constraint orders_rating_check check (rating is null or rating between 1 and 5);

alter table public.orders drop constraint if exists orders_review_check;
alter table public.orders
  add constraint orders_review_check check (review is null or char_length(review) <= 300);

-- Pelanggan tidak boleh mengubah tabel orders secara langsung (dijaga RLS),
-- jadi rating dikirim lewat fungsi ini. Fungsi memeriksa:
--   - pesanan milik pelanggan yang sedang login
--   - pesanan sudah selesai
--   - bintang 1..5, ulasan maks. 300 karakter
create or replace function public.submit_review(p_order_id uuid, p_rating int, p_review text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id = p_order_id;
  if not found or v_order.user_id is distinct from auth.uid() then
    raise exception 'Pesanan tidak ditemukan';
  end if;
  if v_order.status <> 'selesai' then
    raise exception 'Ulasan bisa diberikan setelah pesanan selesai';
  end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Pilih 1 sampai 5 bintang';
  end if;

  update public.orders
     set rating = p_rating,
         review = nullif(left(trim(coalesce(p_review, '')), 300), ''),
         rated_at = now()
   where id = p_order_id;
end;
$$;

revoke all on function public.submit_review(uuid, int, text) from public;
grant execute on function public.submit_review(uuid, int, text) to authenticated;