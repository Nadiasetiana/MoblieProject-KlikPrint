-- =====================================================================
-- KLIKPRINT MODUL 6: PUSH DARI SERVER (trigger database + pg_net)
-- Jalankan SETELAH supabase-admin.sql dan supabase-push.sql.
-- Cara pakai: Supabase Dashboard -> SQL Editor -> New query
--             -> tempel seluruh isi file ini -> Run
-- Aman dijalankan ulang.
--
-- Kenapa di server?
--   Sebelumnya push dikirim dari aplikasi admin. Kalau admin memakai versi web
--   (diblokir browser) atau aplikasinya ditutup, push tidak pernah terkirim.
--   Sekarang DATABASE sendiri yang mengirim ke Expo Push API setiap kali:
--     - status pesanan berubah  -> push ke HP pemesan
--     - pesanan baru dibuat     -> push ke HP semua admin
--   Jadi notifikasi tetap sampai walaupun aplikasi penerima sedang DITUTUP.
--   Setiap push juga dicatat di tabel notification_logs (bisa dicek di Table Editor).
-- =====================================================================

-- 1. pg_net: ekstensi Supabase untuk melakukan HTTP request dari database
create extension if not exists pg_net with schema extensions;

-- 2. Catatan setiap push yang dikirim server
create table if not exists public.notification_logs (
  id          bigint generated always as identity primary key,
  order_id    uuid references public.orders (id) on delete cascade,
  user_id     uuid references auth.users (id) on delete cascade, -- penerima
  event       text not null,  -- 'order_created' / 'status_dicetak' / ...
  title       text not null,
  body        text not null,
  token_count int  not null default 0, -- 0 = penerima tidak punya token (push tidak terkirim)
  created_at  timestamptz not null default now()
);
create index if not exists notification_logs_user_idx on public.notification_logs (user_id, created_at desc);
alter table public.notification_logs enable row level security;

drop policy if exists "Lihat log notifikasi sendiri" on public.notification_logs;
create policy "Lihat log notifikasi sendiri" on public.notification_logs
  for select using (auth.uid() = user_id or public.is_admin());

-- 3. Fungsi pembantu: kirim satu pesan ke semua HP milik seorang pengguna + catat
create or replace function public.send_push_to_user(
  p_user_id uuid, p_order_id uuid, p_event text, p_title text, p_body text
)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_messages jsonb;
  v_count int;
begin
  -- Satu pesan per token (format Expo Push API, sama seperti di modul 3.5)
  select jsonb_agg(jsonb_build_object(
           'to', t.token,
           'title', p_title,
           'body', p_body,
           'sound', 'default',
           'priority', 'high',
           'channelId', 'pesanan',
           'data', jsonb_build_object('screen', '/orders/[id]', 'orderId', p_order_id)
         )),
         count(*)
    into v_messages, v_count
    from public.push_tokens t
   where t.user_id = p_user_id;

  if v_count > 0 then
    perform net.http_post(
      url     := 'https://exp.host/--/api/v2/push/send',
      body    := v_messages,
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
    );
  end if;

  insert into public.notification_logs (order_id, user_id, event, title, body, token_count)
  values (p_order_id, p_user_id, p_event, p_title, p_body, coalesce(v_count, 0));
end;
$$;

-- 4. Trigger: dipanggil otomatis setiap pesanan dibuat / statusnya berubah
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
begin
  if tg_op = 'INSERT' then
    -- Pesanan baru -> kabari semua admin
    for v_admin in select a.user_id from public.admins a where a.user_id <> new.user_id loop
      perform public.send_push_to_user(
        v_admin.user_id, new.id, 'order_created',
        'Pesanan baru masuk 📥',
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
      v_title := 'Pesanan siap diambil ✅';
      v_body  := v_code || ' sudah jadi. Ambil di toko ya!';
    when 'selesai' then
      v_title := 'Terima kasih! 🎉';
      v_body  := v_code || ' sudah diambil. Sampai jumpa lagi di KlikPrint.';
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

drop trigger if exists orders_push_notify on public.orders;
create trigger orders_push_notify
  after insert or update of status on public.orders
  for each row execute function public.notify_order_push();

-- 5. Fungsi pembantu tidak boleh dipanggil langsung dari aplikasi
revoke execute on function public.send_push_to_user(uuid, uuid, text, text, text) from public, anon, authenticated;

-- =====================================================================
-- CEK HASIL (opsional, jalankan terpisah):
--   select event, title, token_count, created_at
--   from public.notification_logs order by created_at desc limit 20;
--
--   select status_code, content::text, created
--   from net._http_response order by created desc limit 5;
-- =====================================================================