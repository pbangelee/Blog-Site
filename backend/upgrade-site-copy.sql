-- Run in the SQL Editor of the existing Along the Way Supabase project.
begin;

create table if not exists public.journal_site_copy (
  key text primary key,
  value text not null,
  constraint journal_site_copy_valid_field check (
    char_length(value) <= case key
      when 'home_title' then 90
      when 'home_intro' then 320
      when 'home_journey_heading' then 90
      when 'home_family_heading' then 90
      when 'about_title' then 90
      when 'about_intro' then 320
      when 'about_body' then 2400
      when 'about_family_heading' then 90
      when 'about_closing' then 320
      when 'journey_title' then 90
      when 'journey_intro' then 320
      when 'photos_title' then 90
      when 'photos_intro' then 320
      when 'footer_note' then 180
      else -1
    end
  )
);

alter table public.journal_site_copy enable row level security;
revoke all on public.journal_site_copy from public, anon, authenticated;
grant select on public.journal_site_copy to anon, authenticated;
grant insert, update on public.journal_site_copy to authenticated;

drop policy if exists "Public can read site text" on public.journal_site_copy;
create policy "Public can read site text" on public.journal_site_copy
  for select to anon, authenticated using (true);

drop policy if exists "Author can add site text" on public.journal_site_copy;
create policy "Author can add site text" on public.journal_site_copy
  for insert to authenticated with check (
    exists (select 1 from public.journal_author where user_id = (select auth.uid()))
  );

drop policy if exists "Author can change site text" on public.journal_site_copy;
create policy "Author can change site text" on public.journal_site_copy
  for update to authenticated
  using (exists (select 1 from public.journal_author where user_id = (select auth.uid())))
  with check (exists (select 1 from public.journal_author where user_id = (select auth.uid())));

commit;
