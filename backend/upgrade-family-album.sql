-- Add and remove photos from family groups through the Writing Room.
begin;

alter table public.journal_site_photos
  add column if not exists album_group text,
  add column if not exists hidden boolean not null default false,
  add column if not exists added_at timestamptz not null default now(),
  alter column path drop not null;

alter table public.journal_site_photos drop constraint if exists journal_site_photos_slot_check;
alter table public.journal_site_photos add constraint journal_site_photos_slot_check check (
  (slot in ('home', 'about') and album_group is null and path is not null and not hidden)
  or (slot ~ '^family-(0[1-9]|1[0-5])$' and album_group is null and (path is not null or hidden))
  or (slot ~ '^album-[0-9a-f-]{36}$' and album_group is not null
    and album_group in ('us', 'original-kids', 'grandkids') and path is not null)
);

drop policy if exists "Public can read site photo settings" on public.journal_site_photos;
create policy "Public can read site photo settings" on public.journal_site_photos
  for select to anon, authenticated using (not hidden);

drop policy if exists "Everyone can read active site photos" on storage.objects;
create policy "Everyone can read active site photos" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'journal-site-photos' and exists (
      select 1 from public.journal_site_photos where path = storage.objects.name and not hidden
    )
  );

drop policy if exists "Author can upload site photos" on storage.objects;
create policy "Author can upload site photos" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'journal-site-photos'
    and name ~ '^(home|about|family-(0[1-9]|1[0-5])|album-[0-9a-f-]{36})/[0-9a-f-]{36}[.]jpg$'
    and exists (select 1 from public.journal_author where user_id = (select auth.uid()))
  );

-- Return public replacements plus the IDs of removed bundled photos, without their private metadata.
create or replace function public.journal_site_photo_feed()
returns table (slot text, path text, alt text, album_group text, hidden boolean, added_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select p.slot, case when not p.hidden then p.path end, case when not p.hidden then p.alt end,
         p.album_group, p.hidden, p.added_at
  from public.journal_site_photos p
  where not p.hidden or p.slot ~ '^family-(0[1-9]|1[0-5])$'
  order by p.added_at, p.slot;
$$;

revoke all on function public.journal_site_photo_feed() from public;
grant execute on function public.journal_site_photo_feed() to anon, authenticated;
notify pgrst, 'reload schema';

commit;
