-- 1. Pengaturan pengantaran di tabel shop_settings (1 baris)
alter table public.shop_settings add column if not exists store_address     text;
alter table public.shop_settings add column if not exists store_lat         double precision not null default -7.921563;
alter table public.shop_settings add column if not exists store_lng         double precision not null default 112.600062;
alter table public.shop_settings add column if not exists delivery_enabled  boolean not null default true;
alter table public.shop_settings add column if not exists delivery_days     integer[] not null default '{1,2,3,4,5,6}';
alter table public.shop_settings add column if not exists delivery_max_km   numeric(5, 1) not null default 15;
alter table public.shop_settings add column if not exists delivery_base_fee integer not null default 2000;
alter table public.shop_settings add column if not exists delivery_step_m   integer not null default 100;
alter table public.shop_settings add column if not exists delivery_step_fee integer not null default 200;
alter table public.shop_settings add column if not exists qris_url          text;

update public.shop_settings
   set store_address = 'Jl. Karyawiguna No.152 A, Babatan, Tegalgondo, Kec. Karang Ploso, Kabupaten Malang, Jawa Timur 65143'
 where id = 1 and store_address is null;

-- Titik toko dari Plus Code 6P4J3JH2+92 (hanya mengganti titik perkiraan versi lama, bukan titik yang sudah diatur admin)
update public.shop_settings
   set store_lat = -7.921563, store_lng = 112.600062
 where id = 1 and store_lat = -7.9010 and store_lng = 112.6090;

alter table public.shop_settings drop constraint if exists shop_settings_delivery_check;
alter table public.shop_settings add constraint shop_settings_delivery_check check (
  delivery_max_km between 1 and 50
  and delivery_base_fee between 0 and 100000
  and delivery_step_m between 50 and 5000
  and delivery_step_fee between 0 and 50000
  and store_lat between -90 and 90
  and store_lng between -180 and 180
  and (store_address is null or char_length(store_address) <= 200)
);

-- 2. Bucket PUBLIK untuk gambar QRIS toko (semua pelanggan perlu melihatnya)
insert into storage.buckets (id, name, public, file_size_limit)
values ('shop-assets', 'shop-assets', true, 5242880)
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit;

drop policy if exists "Admin unggah aset toko" on storage.objects;
create policy "Admin unggah aset toko" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'shop-assets' and public.is_admin());

drop policy if exists "Admin ubah aset toko" on storage.objects;
create policy "Admin ubah aset toko" on storage.objects
  for update to authenticated
  using (bucket_id = 'shop-assets' and public.is_admin());

drop policy if exists "Admin hapus aset toko" on storage.objects;
create policy "Admin hapus aset toko" on storage.objects
  for delete to authenticated
  using (bucket_id = 'shop-assets' and public.is_admin());

-- 3. Kolom pengantaran di pesanan
alter table public.orders add column if not exists fulfillment          text not null default 'ambil';
alter table public.orders add column if not exists delivery_lat         double precision;
alter table public.orders add column if not exists delivery_lng         double precision;
alter table public.orders add column if not exists delivery_address     text;
alter table public.orders add column if not exists delivery_distance_km numeric(6, 1);
alter table public.orders add column if not exists delivery_fee         integer not null default 0;
-- Pembayaran ongkir (terpisah dari pembayaran cetak)
alter table public.orders add column if not exists delivery_pay_method  text not null default 'tunai';
alter table public.orders add column if not exists delivery_pay_status  text not null default 'belum_bayar';
alter table public.orders add column if not exists delivery_proof_path  text;
alter table public.orders add column if not exists delivery_paid_at     timestamptz;

alter table public.orders drop constraint if exists orders_fulfillment_check;
alter table public.orders add constraint orders_fulfillment_check
  check (fulfillment in ('ambil', 'antar'));

alter table public.orders drop constraint if exists orders_delivery_address_len;
alter table public.orders add constraint orders_delivery_address_len
  check (delivery_address is null or char_length(delivery_address) <= 200);

alter table public.orders drop constraint if exists orders_delivery_fee_check;
alter table public.orders add constraint orders_delivery_fee_check check (delivery_fee >= 0);

alter table public.orders drop constraint if exists orders_delivery_pay_check;
alter table public.orders add constraint orders_delivery_pay_check check (
  delivery_pay_method in ('tunai', 'qris')
  and delivery_pay_status in ('belum_bayar', 'menunggu_verifikasi', 'lunas', 'ditolak')
);

-- 4. Jarak garis lurus (rumus Haversine, sama dengan getDistanceKm di aplikasi)
create or replace function public.distance_km(lat1 double precision, lon1 double precision,
                                              lat2 double precision, lon2 double precision)
returns double precision
language sql
immutable
as $$
  select 6371 * 2 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)
  ));
$$;

-- 5. Kurir tersedia hari ini? (WIB)
create or replace function public.is_delivery_available()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select s.delivery_enabled
     and extract(isodow from (now() at time zone 'Asia/Jakarta'))::integer = any (s.delivery_days)
  from public.shop_settings s
  where s.id = 1;
$$;

grant execute on function public.is_delivery_available() to authenticated;

-- 6. Trigger: cek ketersediaan kurir, jangkauan, lalu hitung jarak & ongkir
--    Total pesanan TIDAK ditambah ongkir (ongkir punya tagihan sendiri).
--    Hapus dulu trigger versi lama (versi lama menambahkan ongkir ke total).
drop trigger if exists orders_set_delivery on public.orders;

create or replace function public.set_order_delivery()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.shop_settings%rowtype;
  v_km double precision;
  v_steps integer;
begin
  -- Pembayaran ongkir selalu mulai dari "belum bayar"
  new.delivery_pay_status := 'belum_bayar';
  new.delivery_proof_path := null;
  new.delivery_paid_at    := null;

  if coalesce(new.fulfillment, 'ambil') <> 'antar' then
    new.fulfillment          := 'ambil';
    new.delivery_fee         := 0;
    new.delivery_distance_km := null;
    new.delivery_lat         := null;
    new.delivery_lng         := null;
    new.delivery_address     := null;
    new.delivery_pay_method  := 'tunai';
    return new;
  end if;

  select * into s from public.shop_settings where id = 1;

  if not coalesce(public.is_delivery_available(), false) then
    raise exception 'Pengantaran sedang tidak tersedia hari ini. Silakan pilih ambil di toko.';
  end if;

  if new.delivery_lat is null or new.delivery_lng is null
     or new.delivery_lat not between -90 and 90 or new.delivery_lng not between -180 and 180 then
    raise exception 'Lokasi pengantaran belum diambil. Tekan "Pakai Lokasi Saya" dulu.';
  end if;

  new.delivery_address := nullif(btrim(coalesce(new.delivery_address, '')), '');
  if new.delivery_address is null then
    raise exception 'Alamat pengantaran wajib diisi.';
  end if;

  if coalesce(new.delivery_pay_method, 'tunai') not in ('tunai', 'qris') then
    new.delivery_pay_method := 'tunai';
  end if;

  v_km := public.distance_km(s.store_lat, s.store_lng, new.delivery_lat, new.delivery_lng);
  if v_km > s.delivery_max_km then
    raise exception 'Lokasi di luar area pengantaran Malang (maks. % km dari toko).', s.delivery_max_km;
  end if;

  -- Ongkir = tarif dasar + tarif per kelipatan jarak (dibulatkan ke atas)
  v_steps := ceil((v_km * 1000) / s.delivery_step_m)::integer;
  new.delivery_fee         := s.delivery_base_fee + v_steps * s.delivery_step_fee;
  new.delivery_distance_km := round(v_km::numeric, 1);
  return new;
end;
$$;

create trigger orders_set_delivery
  before insert on public.orders
  for each row execute function public.set_order_delivery();

-- 7. Pelanggan mengirim bukti bayar ongkir (QRIS)
create or replace function public.submit_delivery_proof(p_order_id uuid, p_path text)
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
  if v_order.fulfillment <> 'antar' then
    raise exception 'Pesanan ini tidak memakai pengantaran.';
  end if;
  if v_order.delivery_pay_method <> 'qris' then
    raise exception 'Ongkir pesanan ini dibayar tunai ke kurir.';
  end if;
  if v_order.delivery_pay_status = 'lunas' then
    raise exception 'Ongkir pesanan ini sudah lunas.';
  end if;
  if p_path is null or split_part(p_path, '/', 1) <> auth.uid()::text then
    raise exception 'Lokasi file bukti tidak valid.';
  end if;

  update public.orders
     set delivery_proof_path = p_path,
         delivery_pay_status = 'menunggu_verifikasi',
         updated_at = now()
   where id = p_order_id;
end;
$$;

grant execute on function public.submit_delivery_proof(uuid, text) to authenticated;
-- Admin memverifikasi lewat UPDATE biasa (sudah diizinkan policy "Admin ubah pesanan")

-- 8. Push notifikasi: pesan untuk pesanan antar dibedakan
--    (sama dengan supabase-push-server.sql, hanya bagian 'siap' & 'selesai' yang berubah)
create or replace function public.notify_order_push()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_code  text := 'KP-' || upper(substr(replace(new.id::text, '-', ''), 1, 6));
  v_title text;
  v_body  text;
  v_admin record;
  v_antar boolean := coalesce(new.fulfillment, 'ambil') = 'antar';
begin
  if tg_op = 'INSERT' then
    -- Pesanan baru -> kabari semua admin
    for v_admin in select a.user_id from public.admins a where a.user_id <> new.user_id loop
      perform public.send_push_to_user(
        v_admin.user_id, new.id, 'order_created',
        case when v_antar then 'Pesanan antar masuk 🛵' else 'Pesanan baru masuk 📥' end,
        v_code || ' · ' || new.title || ' dari ' || coalesce(new.customer_name, 'pelanggan')
      );
    end loop;
    return new;
  end if;

  -- UPDATE: hanya kalau status benar-benar berubah
  if new.status is not distinct from old.status then
    return new;
  end if;

  case new.status
    when 'dicetak' then
      v_title := 'Pesananmu sedang dicetak 🖨️';
      v_body  := v_code || ' · ' || new.title || ' sedang diproses.';
    when 'siap' then
      if v_antar then
        v_title := 'Pesananmu sedang diantar 🛵';
        v_body  := v_code || ' sedang menuju lokasimu. Siapkan QR untuk kurir ya!';
      else
        v_title := 'Pesanan siap diambil ✅';
        v_body  := v_code || ' sudah jadi. Ambil di toko ya!';
      end if;
    when 'selesai' then
      v_title := 'Terima kasih! 🎉';
      v_body  := v_code || case when v_antar then ' sudah sampai.' else ' sudah diambil.' end
                 || ' Sampai jumpa lagi di KlikPrint.';
    when 'dibatalkan' then
      v_title := 'Pesanan dibatalkan';
      v_body  := v_code || ' dibatalkan oleh toko. Ketuk untuk detail.';
    else
      return new; -- status lain tidak dikirimi push
  end case;

  perform public.send_push_to_user(new.user_id, new.id, 'status_' || new.status, v_title, v_body);
  return new;
end;
$$;
