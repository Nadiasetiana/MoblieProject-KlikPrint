-- 1. Kolom jam buka (hari: 1 = Senin ... 7 = Minggu)
alter table public.shop_settings add column if not exists open_time time not null default '08:00';
alter table public.shop_settings add column if not exists close_time time not null default '21:00';
alter table public.shop_settings add column if not exists open_days integer[] not null default '{1,2,3,4,5,6}';
alter table public.shop_settings add column if not exists temp_closed boolean not null default false;
alter table public.shop_settings add column if not exists accept_when_closed boolean not null default true;
alter table public.shop_settings add column if not exists closed_note text;

alter table public.shop_settings drop constraint if exists shop_settings_hours_check;
alter table public.shop_settings add constraint shop_settings_hours_check
  check (close_time > open_time);

alter table public.shop_settings drop constraint if exists shop_settings_note_check;
alter table public.shop_settings add constraint shop_settings_note_check
  check (closed_note is null or char_length(closed_note) <= 120);

-- 2. Apakah toko buka sekarang?
create or replace function public.is_shop_open()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not s.temp_closed
     and extract(isodow from (now() at time zone 'Asia/Jakarta'))::integer = any (s.open_days)
     and (now() at time zone 'Asia/Jakarta')::time >= s.open_time
     and (now() at time zone 'Asia/Jakarta')::time <  s.close_time
  from public.shop_settings s
  where s.id = 1;
$$;

-- 3. Kapan toko buka lagi? (sekarang kalau sedang buka, null kalau tutup sementara)
create or replace function public.next_open_at()
returns timestamptz
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  s public.shop_settings%rowtype;
  v_local timestamp := now() at time zone 'Asia/Jakarta';
  v_day date;
begin
  select * into s from public.shop_settings where id = 1;
  if not found or s.temp_closed then
    return null;
  end if;
  if public.is_shop_open() then
    return now();
  end if;
  for i in 0..7 loop
    v_day := v_local::date + i;
    if extract(isodow from v_day)::integer = any (s.open_days)
       and (i > 0 or v_local::time < s.open_time) then
      return (v_day + s.open_time) at time zone 'Asia/Jakarta';
    end if;
  end loop;
  return null;
end;
$$;

-- 4. Status toko untuk banner di aplikasi
drop function if exists public.get_shop_status();
create function public.get_shop_status()
returns table (
  is_open boolean,
  next_open_at timestamptz,
  open_time text,
  close_time text,
  open_days integer[],
  temp_closed boolean,
  accept_when_closed boolean,
  closed_note text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_shop_open(),
    public.next_open_at(),
    to_char(s.open_time, 'HH24:MI'),
    to_char(s.close_time, 'HH24:MI'),
    s.open_days,
    s.temp_closed,
    s.accept_when_closed,
    s.closed_note
  from public.shop_settings s
  where s.id = 1;
$$;

grant execute on function public.get_shop_status() to authenticated;

-- 5. Tolak pesanan baru saat toko tutup (hanya kalau admin mematikan
--    "terima pesanan saat tutup")
create or replace function public.check_shop_open_for_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_accept boolean;
begin
  select accept_when_closed into v_accept from public.shop_settings where id = 1;
  if coalesce(v_accept, true) = false and not coalesce(public.is_shop_open(), true) then
    raise exception 'Toko sedang tutup. Silakan pesan lagi saat toko buka.';
  end if;
  return new;
end;
$$;

drop trigger if exists orders_check_shop_open on public.orders;
create trigger orders_check_shop_open
  before insert on public.orders
  for each row execute function public.check_shop_open_for_order();

-- 6. Info antrean: ditambah starts_at = kapan pengerjaan dimulai
--    (sekarang kalau toko buka, jam buka berikutnya kalau tutup)
drop function if exists public.get_queue_info(uuid);
create function public.get_queue_info(p_order_id uuid)
returns table (queue_no integer, ahead integer, wait_minutes integer, starts_at timestamptz)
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
    )::integer,
    coalesce(public.next_open_at(), now())
  from public.orders o
  where o.status in ('menunggu', 'dicetak')
    and (o.created_at, coalesce(o.queue_no, 0)) < (v_order.created_at, coalesce(v_order.queue_no, 0))
    and o.id <> v_order.id;
end;
$$;

grant execute on function public.get_queue_info(uuid) to authenticated;
