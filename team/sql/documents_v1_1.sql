-- DRAGAN Manager · Документы v1.1 (07.12.2026) — исправление ошибки «column reference "test" is ambiguous» при регистрации.
-- Запускать в Supabase проекта dragan-manager: SQL Editor → вставить всё → Run. Повторный запуск безопасен.
-- Меняется только функция регистрации. Таблицы, номера и данные не трогаются.
-- Ожидаемый результат в конце: строка «Документы v1.1 — OK».

create or replace function public.dg_register_document(
  p_kind text, p_doc_date date, p_order_no text, p_buyer_name text, p_buyer_bin text,
  p_total numeric, p_vat numeric, p_payload jsonb, p_author text)
returns table (id uuid, number text, doc_date date, test boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_role text := public.dg_staff_role();
  v_date date := coalesce(p_doc_date, (now() at time zone 'Asia/Almaty')::date);
  v_year int;
  v_test boolean;
  v_seq  int;
  v_num  text;
  v_id   uuid;
begin
  if v_role is null then raise exception 'Нет доступа'; end if;
  if p_kind not in ('invoice', 'waybill', 'poa') then raise exception 'Неизвестный вид документа'; end if;
  if v_date > (now() at time zone 'Asia/Almaty')::date + 30 then raise exception 'Дата документа слишком далеко в будущем'; end if;
  if p_payload is null then raise exception 'Пустой документ'; end if;
  v_year := extract(year from v_date)::int;
  v_test := v_date < date '2027-01-01';
  insert into public.doc_counters as c (kind, year, test, last) values (p_kind, v_year, v_test, 1)
    on conflict (kind, year, test) do update set last = c.last + 1
    returning c.last into v_seq;
  v_num := case when v_test then 'ТЕСТ-' || v_seq else v_seq::text end;
  insert into public.documents as d (kind, year, test, seq, number, doc_date, order_no, buyer_name, buyer_bin, total, vat, payload, author_name)
    values (p_kind, v_year, v_test, v_seq, v_num, v_date, nullif(trim(coalesce(p_order_no, '')), ''),
            nullif(trim(coalesce(p_buyer_name, '')), ''), nullif(trim(coalesce(p_buyer_bin, '')), ''),
            coalesce(p_total, 0), coalesce(p_vat, 0), p_payload, p_author)
    returning d.id into v_id;
  return query select v_id, v_num, v_date, v_test;
end $$;
revoke all on function public.dg_register_document(text, date, text, text, text, numeric, numeric, jsonb, text) from public, anon;
grant execute on function public.dg_register_document(text, date, text, text, text, numeric, numeric, jsonb, text) to authenticated;

select 'Документы v1.1 — OK' as result;
