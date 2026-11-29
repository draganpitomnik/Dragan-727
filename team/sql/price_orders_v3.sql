-- DRAGAN Manager · Заказы v3 (29.11.2026)
-- Что нового:
--   1) «Постоплата» у заказа: доверенный клиент (например, Екатерина) — резерв фиксируем без предоплаты.
--      Согласованный заказ с постоплатой занимает склад так же, как с предоплатой.
--   2) Сводка заказов для утреннего отчёта Руководителя (n8n), по отдельному секретному ключу.
-- Запускать в Supabase проекта dragan-manager: SQL Editor → New query → вставить всё → Run. Повторный запуск безопасен.
-- Ожидаемый результат: строка «Заказы v3 — OK».

-- 1. Отметка постоплаты.
alter table public.price_orders add column if not exists postpay boolean not null default false;
grant update (postpay) on public.price_orders to authenticated;

-- 2. Ключ для n8n (значение подставлено только в личной копии файла, в репозитории его нет).
insert into public.dg_secrets (name, value) values ('n8n_digest', '__КЛЮЧ_N8N__')
  on conflict (name) do update set value = excluded.value;

-- 3. Выгрузка для таблицы остатков: согласованный заказ с постоплатой считается как с предоплатой (занимает склад).
create or replace function public.dg_stock_export(k text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if k is null or k <> coalesce((select value from public.dg_secrets where name = 'sheet_export'), '-') then raise exception 'bad_key'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_array(e ->> 0, e ->> 1, (e ->> 2)::int,
                     case when o.status = 'agreed' and o.postpay then 'prepaid' else o.status end, o.manager, o.order_no))
      from public.price_orders o,
           jsonb_array_elements(case when o.agreed is not null then o.agreed -> 'i' else o.items end) e
     where o.status not in ('refused', 'cancelled') and (e ->> 2)::int > 0), '[]'::jsonb);
end $$;
revoke all on function public.dg_stock_export(text) from public;
grant execute on function public.dg_stock_export(text) to anon;

-- 4. Сводка заказов для утреннего отчёта: без телефонов и составов — только номер, клиент, менеджер, статус, суммы, даты.
--    Ответ — объект {orders: [...]}, чтобы n8n не дробил его на отдельные элементы.
create or replace function public.dg_orders_digest(k text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if k is null or k <> coalesce((select value from public.dg_secrets where name = 'n8n_digest'), '-') then raise exception 'bad_key'; end if;
  return jsonb_build_object('orders', coalesce((
    select jsonb_agg(jsonb_build_object(
             'no', o.order_no, 'created', o.created_at, 'mgr', o.manager, 'kind', o.kind,
             'client', o.customer_name, 'city', o.city, 'status', o.status, 'source', o.source,
             'sum', coalesce(o.agreed_total, o.total), 'agreed_at', o.agreed_at, 'status_at', o.status_at,
             'postpay', o.postpay) order by o.created_at)
      from public.price_orders o
     where o.created_at > now() - interval '400 days'), '[]'::jsonb));
end $$;
revoke all on function public.dg_orders_digest(text) from public;
grant execute on function public.dg_orders_digest(text) to anon;

select 'Заказы v3 — OK' as result;
