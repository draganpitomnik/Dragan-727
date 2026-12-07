-- Откат «Доверенности клиентов v2». ВНИМАНИЕ: удаляет записи о доверенностях. Сами сканы в Storage остаются —
-- удалить их можно вручную в Supabase → Storage → client-poa.
drop policy if exists client_poa_files_read on storage.objects;
drop policy if exists client_poa_files_ins on storage.objects;
drop trigger if exists client_poas_guard on public.client_poas;
drop function if exists public.client_poas_guard();
drop table if exists public.client_poas;
select 'Откат доверенностей v2 — OK' as result;
