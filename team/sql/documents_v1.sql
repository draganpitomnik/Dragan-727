-- DRAGAN Manager · Документы клиентам: счёт на оплату, накладная З-2, доверенность Д-1 · v1 (07.12.2026)
-- Запускать один раз в Supabase проекта dragan-manager: SQL Editor → вставить всё → Run.
-- Повторный запуск безопасен. Существующие таблицы и данные не трогает.
-- Ожидаемый результат в конце: строка «Документы v1 — OK».
-- Нумерация: у каждого вида документа своя, по годам, с №1. Документы с датой до 01.01.2027 — тестовые (номер «ТЕСТ-N»).

-- 1. Кто сотрудник (та же функция, что у договоров; повтор безопасен).
create or replace function public.dg_staff_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.staff_access
  where user_id = auth.uid() and active and role in ('admin', 'manager')
  limit 1
$$;
revoke all on function public.dg_staff_role() from public, anon;
grant execute on function public.dg_staff_role() to authenticated;

-- 2. Счётчики: вид документа × год × тест/боевой.
create table if not exists public.doc_counters (
  kind text not null check (kind in ('invoice', 'waybill', 'poa')),
  year int  not null,
  test boolean not null,
  last int  not null default 0,
  primary key (kind, year, test)
);
alter table public.doc_counters enable row level security;
revoke all on public.doc_counters from anon, authenticated;

-- 3. Реестр документов. Данные клиентов и водителя — только здесь (не в GitHub).
create table if not exists public.documents (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('invoice', 'waybill', 'poa')),
  year        int  not null,
  test        boolean not null,
  seq         int  not null,
  number      text not null,
  doc_date    date not null,
  order_no    text,
  buyer_name  text,
  buyer_bin   text,
  total       numeric(14, 2) not null default 0,
  vat         numeric(14, 2) not null default 0,
  payload     jsonb not null,
  status      text not null default 'registered' check (status in ('registered', 'annulled')),
  status_note text,
  author_name text,
  created_by  uuid not null default auth.uid(),
  created_at  timestamptz not null default now(),
  unique (kind, year, test, seq)
);
create index if not exists documents_kind_date_idx on public.documents (kind, doc_date desc);

-- 4. Читать могут все сотрудники (обе менеджерки работают с общими клиентами). Писать — только через функции.
alter table public.documents enable row level security;
revoke all on public.documents from anon, authenticated;
grant select on public.documents to authenticated;
drop policy if exists documents_read on public.documents;
create policy documents_read on public.documents for select to authenticated
  using (public.dg_staff_role() is not null);

-- 5. Номер и содержание после регистрации не меняются. Удаление запрещено — только аннулирование.
create or replace function public.dg_documents_guard()
returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'Удалять документы нельзя. Используйте «Аннулировать».'; end if;
  if new.number <> old.number or new.seq <> old.seq or new.kind <> old.kind or new.year <> old.year
     or new.test <> old.test or new.payload <> old.payload or new.doc_date <> old.doc_date or new.total <> old.total then
    raise exception 'Номер и содержание зарегистрированного документа менять нельзя.';
  end if;
  return new;
end $$;
drop trigger if exists documents_guard on public.documents;
create trigger documents_guard before update or delete on public.documents
  for each row execute function public.dg_documents_guard();

-- 6. Регистрация: сервер выдаёт следующий номер. Две менеджерки одновременно — номера не совпадут.
create or replace function public.dg_register_document(
  p_kind text, p_doc_date date, p_order_no text, p_buyer_name text, p_buyer_bin text,
  p_total numeric, p_vat numeric, p_payload jsonb, p_author text)
returns table (id uuid, number text, doc_date date, test boolean)
language plpgsql security definer set search_path = public as $$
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
  insert into public.documents (kind, year, test, seq, number, doc_date, order_no, buyer_name, buyer_bin, total, vat, payload, author_name)
    values (p_kind, v_year, v_test, v_seq, v_num, v_date, nullif(trim(coalesce(p_order_no, '')), ''),
            nullif(trim(coalesce(p_buyer_name, '')), ''), nullif(trim(coalesce(p_buyer_bin, '')), ''),
            coalesce(p_total, 0), coalesce(p_vat, 0), p_payload, p_author)
    returning documents.id into v_id;
  return query select v_id, v_num, v_date, v_test;
end $$;
revoke all on function public.dg_register_document(text, date, text, text, text, numeric, numeric, jsonb, text) from public, anon;
grant execute on function public.dg_register_document(text, date, text, text, text, numeric, numeric, jsonb, text) to authenticated;

-- 7. Аннулирование (ошибка в документе): номер остаётся занятым, документ помечается. Автор или администратор.
create or replace function public.dg_annul_document(p_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_role text := public.dg_staff_role(); v_by uuid;
begin
  if v_role is null then raise exception 'Нет доступа'; end if;
  select created_by into v_by from public.documents where id = p_id;
  if v_by is null then raise exception 'Документ не найден'; end if;
  if v_role <> 'admin' and v_by <> auth.uid() then raise exception 'Аннулировать может автор или администратор'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Укажите причину'; end if;
  update public.documents set status = 'annulled', status_note = trim(p_reason) where id = p_id;
end $$;
revoke all on function public.dg_annul_document(uuid, text) from public, anon;
grant execute on function public.dg_annul_document(uuid, text) to authenticated;

-- 8. Люди, на которых выписываем НАШИ доверенности (водители, директор). Паспортные данные — только здесь.
create table if not exists public.doc_people (
  id         uuid primary key default gen_random_uuid(),
  label      text not null,            -- как видно в списке: «Бакиев (водитель)»
  to_text    text not null,            -- «Выдана …» в дательном падеже: «водителю Бакиеву Жамбылу Адилбаевичу»
  id_no      text not null,
  id_date    date not null,
  id_by      text not null,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.doc_people enable row level security;
revoke all on public.doc_people from anon, authenticated;
grant select, insert, update on public.doc_people to authenticated;
drop policy if exists doc_people_read on public.doc_people;
create policy doc_people_read on public.doc_people for select to authenticated using (public.dg_staff_role() is not null);
drop policy if exists doc_people_ins on public.doc_people;
create policy doc_people_ins on public.doc_people for insert to authenticated with check (public.dg_staff_role() = 'admin');
drop policy if exists doc_people_upd on public.doc_people;
create policy doc_people_upd on public.doc_people for update to authenticated using (public.dg_staff_role() = 'admin') with check (public.dg_staff_role() = 'admin');

select 'Документы v1 — OK' as result;
