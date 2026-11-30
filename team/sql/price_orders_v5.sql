-- DRAGAN Manager · Заказы v5 (30.11.2026): сколько денег получено по заказу.
-- Менеджер вписывает в «Заказах» сумму, которую реально получил (предоплата 50% или вся сумма);
-- кабинет показывает «осталось оплатить». Сумма попадает и в утреннюю сводку.
-- Запускать в Supabase проекта dragan-manager: SQL Editor → New query → вставить всё → Run. Повторный запуск безопасен.
-- Ожидаемый результат: строка «Заказы v5 — OK».

-- 1. Поле «получено, ₸». Пусто = ещё не вносили.
alter table public.price_orders add column if not exists paid_amount numeric(14, 2);
alter table public.price_orders drop constraint if exists price_orders_paid_amount_check;
alter table public.price_orders add constraint price_orders_paid_amount_check check (paid_amount is null or paid_amount >= 0);
grant update (paid_amount) on public.price_orders to authenticated;

-- 2. Утренняя сводка: + получено.
create or replace function public.dg_orders_digest(k text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if k is null or k <> coalesce((select value from public.dg_secrets where name = 'n8n_digest'), '-') then raise exception 'bad_key'; end if;
  return jsonb_build_object('orders', coalesce((
    select jsonb_agg(jsonb_build_object(
             'no', o.order_no, 'created', o.created_at, 'mgr', o.manager, 'kind', o.kind,
             'client', o.customer_name, 'city', o.city, 'status', o.status, 'source', o.source,
             'sum', coalesce(o.agreed_total, o.total), 'agreed_at', o.agreed_at, 'status_at', o.status_at,
             'postpay', o.postpay, 'paid', o.paid_amount) order by o.created_at)
      from public.price_orders o
     where o.created_at > now() - interval '400 days'), '[]'::jsonb));
end $$;
revoke all on function public.dg_orders_digest(text) from public;
grant execute on function public.dg_orders_digest(text) to anon;

select 'Заказы v5 — OK' as result;
