-- =====================================================================
-- KLIKPRINT: fitur ADMIN + pesanan tersimpan di Supabase
-- Lengkap: bisa dijalankan walaupun tabel orders sudah/belum dibuat.
-- Cara pakai: Supabase Dashboard -> SQL Editor -> New query
--             -> tempel seluruh isi file ini -> Run
-- Aman dijalankan ulang (pakai "if not exists" / "drop ... if exists").
-- =====================================================================

-- 0. Tabel pesanan (dilewati kalau sudah ada) + RLS dasar pelanggan
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null,
  total integer not null default 0,
  status text not null default 'menunggu',
  created_at timestamptz not null default now()
);
alter table public.orders enable row level security;

drop policy if exists "Lihat pesanan sendiri" on public.orders;
create policy "Lihat pesanan sendiri" on public.orders
  for select using (auth.uid() = user_id);

drop policy if exists "Tambah pesanan sendiri" on public.orders;
create policy "Tambah pesanan sendiri" on public.orders
  for insert with check (auth.uid() = user_id);

-- 1. Kolom tambahan untuk detail pesanan & data pemesan
alter table public.orders add column if not exists customer_name  text;
alter table public.orders add column if not exists customer_email text;
alter table public.orders add column if not exists service_name   text;
alter table public.orders add column if not exists sheets         integer not null default 1;
alter table public.orders add column if not exists discount       integer not null default 0;
alter table public.orders add column if not exists voucher_code   text;
alter table public.orders add column if not exists file_name      text;
alter table public.orders add column if not exists file_size      bigint;
alter table public.orders add column if not exists file_type      text;
alter table public.orders add column if not exists file_source    text;
alter table public.orders add column if not exists updated_at     timestamptz not null default now();

-- 2. Status baru: menunggu -> dicetak -> siap (diambil) -> selesai, atau dibatalkan
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('menunggu', 'dicetak', 'siap', 'selesai', 'dibatalkan'));

-- 3. Tabel ADMIN: hanya diisi lewat SQL Editor (pelanggan tidak bisa menambah dirinya)
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

drop policy if exists "Cek status admin sendiri" on public.admins;
create policy "Cek status admin sendiri" on public.admins
  for select using (auth.uid() = user_id);
-- Tidak ada policy insert/update/delete -> dari aplikasi tidak bisa mengubah tabel admins.

-- 4. Fungsi bantu: apakah pengguna yang login adalah admin?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 5. Policy pesanan
--    Pelanggan: lihat & buat pesanan sendiri (policy lama tetap berlaku).
--    Pelanggan TIDAK boleh mengubah status sendiri -> policy update lama dihapus.
drop policy if exists "Ubah pesanan sendiri" on public.orders;

--    Admin: lihat SEMUA pesanan dan ubah statusnya.
drop policy if exists "Admin lihat semua pesanan" on public.orders;
create policy "Admin lihat semua pesanan" on public.orders
  for select using (public.is_admin());

drop policy if exists "Admin ubah pesanan" on public.orders;
create policy "Admin ubah pesanan" on public.orders
  for update using (public.is_admin()) with check (public.is_admin());

-- 6. Realtime: daftar pesanan langsung berubah tanpa refresh
do $$
begin
  alter publication supabase_realtime add table public.orders;
exception when duplicate_object then null;
end $$;

-- =====================================================================
-- 7. JADIKAN SEBUAH AKUN SEBAGAI ADMIN
--    Daftar dulu akunnya lewat aplikasi, lalu ganti email di bawah dan Run:
--
--    insert into public.admins (user_id)
--    select id from auth.users where email = 'admin@klikprint.com'
--    on conflict do nothing;
-- =====================================================================
