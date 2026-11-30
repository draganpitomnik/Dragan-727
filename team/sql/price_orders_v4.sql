-- DRAGAN Manager · Остатки в базе v4 (30.11.2026)
-- Зачем: (1) клиентский прайс сам прячет позиции, где свободно 0; (2) на странице согласования заказа
--        строки, где не хватает, подсвечиваются красным (с учётом чужих «обещано, ждёт оплаты»).
-- Откуда цифры: скрипт таблицы «Заказы и резервы менеджеров» каждые 5 минут отправляет сюда лист «Остатки»
--        (растение, тара, всего, свободно, обещано, в новых заявках). Считает по-прежнему таблица — база только хранит.
-- Запускать в Supabase проекта dragan-manager: SQL Editor → New query → вставить всё → Run. Повторный запуск безопасен.
-- Ожидаемый результат: строка «Остатки v4 — OK».

-- 1. Таблица остатков (копия листа «Остатки»). Напрямую никому не видна — только через функции ниже.
create table if not exists public.dg_stock (
  plant text not null, tara text not null,
  total int not null default 0, free int not null default 0, promised int not null default 0, fresh int not null default 0,
  primary key (plant, tara));
alter table public.dg_stock enable row level security;
revoke all on public.dg_stock from anon, authenticated;
create table if not exists public.dg_stock_meta (id int primary key default 1, updated_at timestamptz, n int);
alter table public.dg_stock_meta enable row level security;
revoke all on public.dg_stock_meta from anon, authenticated;

-- 2. Ключ скрипта таблицы (значение подставлено только в личной копии файла, в репозитории его нет).
insert into public.dg_secrets (name, value) values ('stock_push', '__КЛЮЧ_ОСТАТКОВ__')
  on conflict (name) do update set value = excluded.value;

-- 3. Скрипт таблицы присылает лист целиком: [[растение, тара, всего, свободно, обещано, в новых], ...].
--    Меньше 50 строк — не принимаем (защита от пустого/сломанного листа).
create or replace function public.dg_stock_push(k text, r jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if k is null or k <> coalesce((select value from public.dg_secrets where name = 'stock_push'), '-') then raise exception 'bad_key'; end if;
  if jsonb_typeof(r) <> 'array' or jsonb_array_length(r) < 50 then raise exception 'too_few_rows'; end if;
  delete from public.dg_stock where true;
  insert into public.dg_stock (plant, tara, total, free, promised, fresh)
  select distinct on (trim(e ->> 0), trim(e ->> 1)) trim(e ->> 0), trim(e ->> 1),
         coalesce(round((nullif(e ->> 2, ''))::numeric), 0), coalesce(round((nullif(e ->> 3, ''))::numeric), 0),
         coalesce(round((nullif(e ->> 4, ''))::numeric), 0), coalesce(round((nullif(e ->> 5, ''))::numeric), 0)
    from jsonb_array_elements(r) e
   where coalesce(trim(e ->> 0), '') <> '' and coalesce(trim(e ->> 1), '') <> ''
   order by trim(e ->> 0), trim(e ->> 1)
  on conflict (plant, tara) do update set total = excluded.total, free = excluded.free, promised = excluded.promised, fresh = excluded.fresh;
  get diagnostics n = row_count;
  insert into public.dg_stock_meta (id, updated_at, n) values (1, now(), n)
    on conflict (id) do update set updated_at = excluded.updated_at, n = excluded.n;
  return jsonb_build_object('ok', true, 'n', n);
end $$;
revoke all on function public.dg_stock_push(text, jsonb) from public;
grant execute on function public.dg_stock_push(text, jsonb) to anon;

-- 4. Для клиентского прайса (без входа): ТОЛЬКО названия, где свободно минус обещано <= 0. Никаких цифр.
--    Если таблица не присылала данные больше 2 суток — отдаём пустой список (прайс показывает всё, как раньше).
create or replace function public.dg_soldout()
returns jsonb language sql stable security definer set search_path = public as $$
  select case when (select updated_at from public.dg_stock_meta where id = 1) > now() - interval '2 days'
    then coalesce((select jsonb_agg(jsonb_build_array(plant, tara)) from public.dg_stock where free - promised <= 0), '[]'::jsonb)
    else '[]'::jsonb end
$$;
revoke all on function public.dg_soldout() from public;
grant execute on function public.dg_soldout() to anon, authenticated;

-- 5. Для страницы согласования (только сотрудники): цифры по всем позициям + время обновления.
create or replace function public.dg_stock_free()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if public.dg_staff_role() is null then raise exception 'not_staff'; end if;
  return jsonb_build_object(
    'u', (select to_char(updated_at at time zone 'Asia/Almaty', 'DD.MM HH24:MI') from public.dg_stock_meta where id = 1),
    'r', coalesce((select jsonb_agg(jsonb_build_array(plant, tara, total, free, promised, fresh)) from public.dg_stock), '[]'::jsonb));
end $$;
revoke all on function public.dg_stock_free() from public, anon;
grant execute on function public.dg_stock_free() to authenticated;

select 'Остатки v4 — OK' as result;
