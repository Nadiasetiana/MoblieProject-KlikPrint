-- =====================================================================
-- KLIKPRINT MODUL 6: tabel PUSH TOKEN
-- Jalankan SETELAH supabase-admin.sql (butuh fungsi public.is_admin()).
-- Cara pakai: Supabase Dashboard -> SQL Editor -> New query
--             -> tempel seluruh isi file ini -> Run
-- Aman dijalankan ulang.
-- =====================================================================

-- 1. Satu baris = satu HP (token unik). Satu akun boleh punya beberapa HP.
create table if not exists public.push_tokens (
  token      text primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  platform   text,
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user_id_idx on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;

-- Pengguna hanya boleh melihat token miliknya sendiri.
-- Tidak ada policy insert/update/delete: penulisan lewat fungsi di bawah.
drop policy if exists "Lihat token sendiri" on public.push_tokens;
create policy "Lihat token sendiri" on public.push_tokens
  for select using (auth.uid() = user_id);

-- 2. Simpan token HP ini untuk akun yang sedang login.
--    Kalau HP yang sama dipakai login akun lain, token pindah ke akun baru.
create or replace function public.register_push_token(p_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Harus login untuk menyimpan push token';
  end if;
  insert into public.push_tokens (token, user_id, platform, updated_at)
  values (p_token, auth.uid(), p_platform, now())
  on conflict (token) do update
    set user_id = auth.uid(), platform = excluded.platform, updated_at = now();
end;
$$;

-- 3. Hapus token HP ini (dipanggil saat logout)
create or replace function public.unregister_push_token(p_token text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;

-- 4. Ambil token seorang pengguna: boleh untuk dirinya sendiri atau admin
create or replace function public.get_push_tokens(p_user_id uuid)
returns table (token text)
language sql
stable
security definer
set search_path = public
as $$
  select t.token from public.push_tokens t
  where t.user_id = p_user_id
    and (p_user_id = auth.uid() or public.is_admin());
$$;

grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;
grant execute on function public.get_push_tokens(uuid) to authenticated;