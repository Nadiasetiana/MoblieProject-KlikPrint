-- 1. Lokasi file di Storage untuk setiap pesanan
alter table public.orders add column if not exists file_path text;

-- 2. Bucket privat (public = false -> wajib pakai signed URL untuk membuka)
insert into storage.buckets (id, name, public, file_size_limit)
values ('order-files', 'order-files', false, 20971520)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit;

-- 3. Pelanggan mengunggah hanya ke foldernya sendiri: <user_id>/<nama-file>
drop policy if exists "Unggah file pesanan sendiri" on storage.objects;
create policy "Unggah file pesanan sendiri" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'order-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 4. Membuka file: pemilik file atau admin
drop policy if exists "Lihat file pesanan" on storage.objects;
create policy "Lihat file pesanan" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'order-files'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

-- 5. Admin boleh menghapus file (misalnya setelah pesanan selesai)
drop policy if exists "Admin hapus file pesanan" on storage.objects;
create policy "Admin hapus file pesanan" on storage.objects
  for delete to authenticated
  using (bucket_id = 'order-files' and public.is_admin());

