-- 1. Kolom baru
alter table public.orders add column if not exists queue_no integer;
alter table public.orders add column if not exists est_minutes integer;

-- 2. Rumus perkiraan lama pengerjaan (menit)
--    persiapan 3 menit + waktu per lembar sesuai layanan + finishing
--    Ubah angka di sini kalau kecepatan cetak toko berbeda.
create or replace function public.estimate_print_minutes(
  p_service_name text,
  p_sheets integer,
  p_print_options text
) returns integer
language sql
immutable
as $$
  select (
    3
    + ceil(
        greatest(coalesce(p_sheets, 1), 1) *
        case
          when p_service_name ilike '%poster%' then 4.0
          when p_service_name ilike '%foto%'   then 1.0
          when coalesce(p_print_options, '') ilike '%berwarna%' then 0.5
          else 0.2
        end
      )
    + case when coalesce(p_print_options, '') ilike '%jilid%'   then 10 else 0 end
    + case when coalesce(p_print_options, '') ilike '%laminasi%' then 5 else 0 end
  )::integer;
$$;

-- 3. Trigger: isi nomor antrean & perkiraan menit setiap pesanan baru
create or replace function public.set_order_queue()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  -- kunci sebentar supaya 2 pesanan bersamaan tidak dapat nomor yang sama
  perform pg_advisory_xact_lock(hashtext('klikprint_queue'));

  select coalesce(max(queue_no), 0) + 1
    into new.queue_no
    from public.orders
   where (created_at at time zone 'Asia/Jakarta')::date = v_today;

  new.est_minutes := public.estimate_print_minutes(new.service_name, new.sheets, new.print_options);
  return new;
end;
$$;

drop trigger if exists orders_set_queue on public.orders;
create trigger orders_set_queue
  before insert on public.orders
  for each row execute function public.set_order_queue();

-- 4. Isi data lama: nomor antrean per hari sesuai urutan waktu pesan
update public.orders o
   set queue_no = q.rn
  from (
    select id,
           row_number() over (
             partition by (created_at at time zone 'Asia/Jakarta')::date
             order by created_at
           ) as rn
      from public.orders
  ) q
 where o.id = q.id
   and o.queue_no is null;

update public.orders
   set est_minutes = public.estimate_print_minutes(service_name, sheets, print_options)
 where est_minutes is null;

-- 5. Info antrean untuk satu pesanan (hanya pemilik pesanan atau admin)
--    ahead        : jumlah pesanan aktif yang masuk lebih dulu
--    wait_minutes : perkiraan menit sampai pesanan ini selesai dicetak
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
    (coalesce(sum(o.est_minutes), 0)
      + case when v_order.status in ('menunggu', 'dicetak') then coalesce(v_order.est_minutes, 5) else 0 end
    )::integer
  from public.orders o
  where o.status in ('menunggu', 'dicetak')
    and (o.created_at, coalesce(o.queue_no, 0)) < (v_order.created_at, coalesce(v_order.queue_no, 0))
    and o.id <> v_order.id;
end;
$$;

grant execute on function public.get_queue_info(uuid) to authenticated;
