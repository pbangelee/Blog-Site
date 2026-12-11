-- Run in the SQL Editor of the existing Along the Way Supabase project.
begin;

create table if not exists public.journal_site_photos (
  slot text primary key check (slot in ('home', 'about')),
  path text not null unique,
  alt text not null check (char_length(btrim(alt)) between 1 and 300),
  check (path ~ ('^' || slot || '/[0-9a-f-]{36}[.]jpg$'))
);

alter table public.journal_site_photos enable row level security;
revoke all on public.journal_site_photos from public, anon, authenticated;
grant select on public.journal_site_photos to anon, authenticated;
grant insert, update, delete on public.journal_site_photos to authenticated;

drop policy if exists "Public can read site photo settings" on public.journal_site_photos;
create policy "Public can read site photo settings" on public.journal_site_photos
  for select to anon, authenticated using (true);

drop policy if exists "Only author manages site photo settings" on public.journal_site_photos;
create policy "Only author manages site photo settings" on public.journal_site_photos
  for all to authenticated
  using (exists (select 1 from public.journal_author where user_id = (select auth.uid())))
  with check (exists (select 1 from public.journal_author where user_id = (select auth.uid())));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('journal-site-photos', 'journal-site-photos', false, 1500000, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "Everyone can read active site photos" on storage.objects;
create policy "Everyone can read active site photos" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'journal-site-photos' and exists (
      select 1 from public.journal_site_photos where path = storage.objects.name
    )
  );

drop policy if exists "Author can read site photo uploads" on storage.objects;
create policy "Author can read site photo uploads" on storage.objects
  for select to authenticated using (
    bucket_id = 'journal-site-photos'
    and exists (select 1 from public.journal_author where user_id = (select auth.uid()))
  );

drop policy if exists "Author can upload site photos" on storage.objects;
create policy "Author can upload site photos" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'journal-site-photos'
    and name ~ '^(home|about)/[0-9a-f-]{36}[.]jpg$'
    and exists (select 1 from public.journal_author where user_id = (select auth.uid()))
  );

drop policy if exists "Author can clean up replaced site photos" on storage.objects;
create policy "Author can clean up replaced site photos" on storage.objects
  for delete to authenticated using (
    bucket_id = 'journal-site-photos'
    and exists (select 1 from public.journal_author where user_id = (select auth.uid()))
    and not exists (select 1 from public.journal_site_photos where path = storage.objects.name)
  );

commit;
