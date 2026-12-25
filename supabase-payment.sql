-- 1. Kolom pembayaran di tabel orders
alter table public.orders add column if not exists payment_method text not null default 'tunai';
alter table public.orders add column if not exists payment_status text not null default 'belum_bayar';
alter table public.orders add column if not exists payment_proof_path text;
alter table public.orders add column if not exists payment_note text;   -- alasan ditolak
alter table public.orders add column if not exists paid_at timestamptz;

alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders add constraint orders_payment_method_check
  check (payment_method in ('tunai', 'transfer'));

alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check
  check (payment_status in ('belum_bayar', 'menunggu_verifikasi', 'lunas', 'ditolak'));

-- 2. Info rekening / e-wallet toko (diatur admin di halaman Atur Toko)
alter table public.shop_settings add column if not exists payment_info text
  default 'Transfer ke BCA 1234567890 a.n. KlikPrint, atau ShopeePay/Gopay 085852167180.';

alter table public.shop_settings drop constraint if exists shop_settings_payment_info_check;
alter table public.shop_settings add constraint shop_settings_payment_info_check
  check (payment_info is null or char_length(payment_info) <= 300);

-- 3. Pelanggan mengirim bukti transfer
--    (pelanggan tidak boleh UPDATE tabel orders langsung, jadi lewat fungsi ini)
create or replace function public.submit_payment_proof(p_order_id uuid, p_path text)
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
    raise exception 'Pesanan tidak ditemukan.';
  end if;
  if v_order.payment_method <> 'transfer' then
    raise exception 'Pesanan ini dibayar tunai di kasir.';
  end if;
  if v_order.payment_status = 'lunas' then
    raise exception 'Pesanan ini sudah lunas.';
  end if;
  -- file bukti harus ada di folder milik pelanggan sendiri
  if p_path is null or split_part(p_path, '/', 1) <> auth.uid()::text then
    raise exception 'Lokasi file bukti tidak valid.';
  end if;

  update public.orders
     set payment_proof_path = p_path,
         payment_status = 'menunggu_verifikasi',
         payment_note = null,
         updated_at = now()
   where id = p_order_id;
end;
$$;

grant execute on function public.submit_payment_proof(uuid, text) to authenticated;

