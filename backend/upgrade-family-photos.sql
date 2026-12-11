-- Extend the existing Site photos settings to the bundled family album slots.
begin;

alter table public.journal_site_photos
  drop constraint if exists journal_site_photos_slot_check;

alter table public.journal_site_photos
  add constraint journal_site_photos_slot_check
  check (slot in ('home', 'about') or slot ~ '^family-(0[1-9]|1[0-5])$');

drop policy if exists "Author can upload site photos" on storage.objects;
create policy "Author can upload site photos" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'journal-site-photos'
    and name ~ '^(home|about|family-(0[1-9]|1[0-5]))/[0-9a-f-]{36}[.]jpg$'
    and exists (select 1 from public.journal_author where user_id = (select auth.uid()))
  );

commit;
