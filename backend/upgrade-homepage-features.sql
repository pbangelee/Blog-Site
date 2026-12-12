-- Allow homepage section wording and selections in the existing author-only Site pages editor.
begin;

alter table public.journal_site_copy
  drop constraint if exists journal_site_copy_valid_field;

alter table public.journal_site_copy
  add constraint journal_site_copy_valid_field check (
    char_length(value) <= case key
      when 'home_title' then 90
      when 'home_intro' then 320
      when 'home_opening_link' then 60
      when 'home_journal_heading' then 90
      when 'home_journal_empty_heading' then 90
      when 'home_journal_empty' then 320
      when 'home_journal_link' then 60
      when 'home_random_heading' then 90
      when 'home_random_intro' then 320
      when 'home_random_link' then 60
      when 'home_tags_heading' then 90
      when 'home_tags_intro' then 320
      when 'home_journey_heading' then 90
      when 'home_journey_link' then 60
      when 'home_family_eyebrow' then 60
      when 'home_family_heading' then 90
      when 'home_family_intro' then 320
      when 'home_family_link' then 60
      when 'home_family_hint' then 90
      when 'home_photos_eyebrow' then 60
      when 'home_photos_heading' then 90
      when 'home_photos_link' then 60
      when 'home_photos_story_link' then 60
      when 'home_photos_hint' then 60
      when 'home_featured_tags' then 4096
      when 'home_featured_photos' then 8192
      when 'about_title' then 90
      when 'about_intro' then 320
      when 'about_body' then 2400
      when 'about_postcard_place' then 40
      when 'about_sign' then 80
      when 'about_family_eyebrow' then 60
      when 'about_family_heading' then 90
      when 'about_closing' then 320
      when 'journey_title' then 90
      when 'journey_intro' then 320
      when 'photos_title' then 90
      when 'photos_intro' then 320
      when 'footer_note' then 180
      else -1
    end
  );

commit;
