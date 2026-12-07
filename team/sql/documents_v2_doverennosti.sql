-- DRAGAN Manager · Документы v2 (07.12.2026) — доверенности клиентов со сканами.
-- Запускать в Supabase проекта dragan-manager: SQL Editor → вставить всё → Run. Повторный запуск безопасен.
-- Что появится: таблица client_poas (номер, дата, кому, срок, покупатель по БИН, путь к скану)
-- и закрытая папка Storage «client-poa» (сканы видят только сотрудники кабинета; в доверенности паспортные данные).
-- Удалять сканы и записи нельзя никому из кабинета — храним «на случай чего».
-- Откат: documents_v2_doverennosti_otkat.sql
-- Ожидаемый результат в конце: строка «Доверенности клиентов v2 — OK».

create table if not exists public.client_poas (
  id uuid primary key default gen_random_uuid(),
  buyer_bin   text,
  buyer_name  text,
  poa_no      text not null,
  poa_date    date not null,
  poa_to      text not null,
  valid_to    date,
  file_path   text,
  file_name   text,
  original_received boolean not null default false,
  author_name text,
  created_at  timestamptz not null default now()
);
create index if not exists client_poas_bin_idx on public.client_poas (buyer_bin, valid_to desc);
alter table public.client_poas enable row level security;
revoke all on public.client_poas from anon;

drop policy if exists client_poas_read on public.client_poas;
create policy client_poas_read on public.client_poas for select to authenticated using (public.dg_staff_role() is not null);
drop policy if exists client_poas_ins on public.client_poas;
create policy client_poas_ins on public.client_poas for insert to authenticated with check (public.dg_staff_role() is not null);
-- менять можно только отметку «оригинал получен» и прикрепить скан позже (проверка — в триггере)
drop policy if exists client_poas_upd on public.client_poas;
create policy client_poas_upd on public.client_poas for update to authenticated using (public.dg_staff_role() is not null) with check (public.dg_staff_role() is not null);

create or replace function public.client_poas_guard() returns trigger language plpgsql as $$
begin
  if new.poa_no is distinct from old.poa_no or new.poa_date is distinct from old.poa_date or new.poa_to is distinct from old.poa_to
     or new.valid_to is distinct from old.valid_to or new.buyer_bin is distinct from old.buyer_bin
     or (old.file_path is not null and new.file_path is distinct from old.file_path) then
    raise exception 'Доверенность уже сохранена — данные не меняются. Ошиблись — внесите новую.';
  end if;
  return new;
end $$;
drop trigger if exists client_poas_guard on public.client_poas;
create trigger client_poas_guard before update on public.client_poas for each row execute function public.client_poas_guard();

-- закрытая папка для сканов: до 10 МБ, фото и PDF
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('client-poa', 'client-poa', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists client_poa_files_read on storage.objects;
create policy client_poa_files_read on storage.objects for select to authenticated
  using (bucket_id = 'client-poa' and public.dg_staff_role() is not null);
drop policy if exists client_poa_files_ins on storage.objects;
create policy client_poa_files_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'client-poa' and public.dg_staff_role() is not null);

select 'Доверенности клиентов v2 — OK' as result;
