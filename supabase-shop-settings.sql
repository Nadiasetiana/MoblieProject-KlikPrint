-- 1. Tabel pengaturan (selalu hanya 1 baris, id = 1)
create table if not exists public.shop_settings (
  id integer primary key default 1 check (id = 1),
  prep_minutes integer not null default 2,          -- persiapan tiap pesanan
  doc_bw_seconds integer not null default 10,       -- dokumen hitam putih, per lembar
  doc_color_seconds integer not null default 20,    -- dokumen berwarna, per lembar
  photo_seconds integer not null default 40,        -- foto, per lembar
  poster_minutes integer not null default 3,        -- poster, per lembar
  binding_minutes integer not null default 5,       -- jilid, per pesanan
  laminating_minutes integer not null default 3,    -- laminasi, per pesanan
  updated_at timestamptz not null default now()
);

insert into public.shop_settings (id) values (1) on conflict (id) do nothing;

alter table public.shop_settings enable row level security;

drop policy if exists "Semua bisa lihat pengaturan toko" on public.shop_settings;
create policy "Semua bisa lihat pengaturan toko" on public.shop_settings
  for select to authenticated using (true);

drop policy if exists "Admin ubah pengaturan toko" on public.shop_settings;
create policy "Admin ubah pengaturan toko" on public.shop_settings
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 2. Rumus perkiraan menit sekarang membaca angka dari shop_settings
create or replace function public.estimate_print_minutes(
  p_service_name text,
  p_sheets integer,
  p_print_options text
) returns integer
language sql
stable
security definer
set search_path = public
as $$
  select (
    s.prep_minutes
    + ceil(
        greatest(coalesce(p_sheets, 1), 1) *
        case
          when p_service_name ilike '%poster%' then s.poster_minutes * 60
          when p_service_name ilike '%foto%'   then s.photo_seconds
          when coalesce(p_print_options, '') ilike '%berwarna%' then s.doc_color_seconds
          else s.doc_bw_seconds
        end / 60.0
      )
    + case when coalesce(p_print_options, '') ilike '%jilid%'    then s.binding_minutes    else 0 end
    + case when coalesce(p_print_options, '') ilike '%laminasi%' then s.laminating_minutes else 0 end
  )::integer
  from public.shop_settings s
  where s.id = 1;
$$;

-- 3. Info antrean: perkiraan dihitung ulang dengan angka terbaru
--    (pesanan lama ikut berubah begitu admin mengubah pengaturan)
drop function if exists public.get_queue_info(uuid);
create function public.get_queue_info(p_order_id uuid)
returns table (queue_no integer, ahead integer, wait_minutes integer)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id = p_order_id;
  if not found then
    return;
  end if;
  if v_order.user_id is distinct from auth.uid() and not public.is_admin() then
    raise exception 'Tidak boleh melihat antrean pesanan ini';
  end if;

  return query
  select
    v_order.queue_no,
    count(o.id)::integer,
    (coalesce(sum(public.estimate_print_minutes(o.service_name, o.sheets, o.print_options)), 0)
      + case when v_order.status in ('menunggu', 'dicetak')
             then public.estimate_print_minutes(v_order.service_name, v_order.sheets, v_order.print_options)
             else 0 end
    )::integer
  from public.orders o
  where o.status in ('menunggu', 'dicetak')
    and (o.created_at, coalesce(o.queue_no, 0)) < (v_order.created_at, coalesce(v_order.queue_no, 0))
    and o.id <> v_order.id;
end;
$$;

grant execute on function public.get_queue_info(uuid) to authenticated;

-- 4. Perbarui catatan est_minutes pesanan yang masih aktif
update public.orders
   set est_minutes = public.estimate_print_minutes(service_name, sheets, print_options)
 where status in ('menunggu', 'dicetak');
