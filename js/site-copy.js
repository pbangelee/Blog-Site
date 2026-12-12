/* Public page text and the matching fields in the Writing Room. */
window.JournalSiteCopy = (() => {
  const config = window.JOURNAL_CONFIG || {};
  const fields = {
    home_title: { page: 'Home', section: 'Opening', label: 'Opening title', limit: 90, fallback: 'Along the Way' },
    home_intro: { page: 'Home', section: 'Opening', label: 'Opening description', limit: 320, fallback: config.welcomeIntro || 'A journey of faith, family, and service.' },
    home_opening_link: { page: 'Home', section: 'Opening', label: 'Opening link', limit: 60, fallback: 'Explore the journal' },
    home_journal_heading: { page: 'Home', section: 'Journal', label: 'Latest entries heading', limit: 90, fallback: 'Latest entries' },
    home_journal_empty_heading: { page: 'Home', section: 'Journal', label: 'Empty journal heading', limit: 90, fallback: 'The journal' },
    home_journal_empty: { page: 'Home', section: 'Journal', label: 'Empty journal message', limit: 320, fallback: 'Our first entries will appear here when we share them.' },
    home_journal_link: { page: 'Home', section: 'Journal', label: 'All entries link', limit: 60, fallback: 'All entries' },
    home_random_heading: { page: 'Home', section: 'Journal', label: 'Random story heading', limit: 90, fallback: 'Not sure where to start?' },
    home_random_intro: { page: 'Home', section: 'Journal', label: 'Random story description', limit: 320, fallback: 'Let the journal choose for you. One story, picked at random.' },
    home_random_link: { page: 'Home', section: 'Journal', label: 'Random story button', limit: 60, fallback: 'Read a random entry' },
    home_tags_heading: { page: 'Home', section: 'Tags', label: 'Tags section heading', limit: 90, fallback: 'What we’re learning along the way' },
    home_tags_intro: { page: 'Home', section: 'Tags', label: 'Tags section introduction', limit: 320, fallback: 'Explore by themes.' },
    home_journey_heading: { page: 'Home', section: 'Journey', label: 'Journey section heading', limit: 90, fallback: 'The journey so far' },
    home_journey_link: { page: 'Home', section: 'Journey', label: 'Browse by year link', limit: 60, fallback: 'Browse by year' },
    home_family_eyebrow: { page: 'Home', section: 'Family', label: 'Family section small heading', limit: 60, fallback: 'The people along the way' },
    home_family_heading: { page: 'Home', section: 'Family', label: 'Family section heading', limit: 90, fallback: 'A little more about us.' },
    home_family_intro: { page: 'Home', section: 'Family', label: 'Family section description', limit: 320, fallback: 'Meet our family, one photograph at a time.' },
    home_family_link: { page: 'Home', section: 'Family', label: 'Family album link', limit: 60, fallback: 'Open our family album' },
    home_family_hint: { page: 'Home', section: 'Family', label: 'Family photo hint', limit: 90, fallback: 'tap a photo to open it' },
    home_photos_eyebrow: { page: 'Home', section: 'Photo strip', label: 'Photo strip small heading', limit: 60, fallback: 'Little glimpses' },
    home_photos_heading: { page: 'Home', section: 'Photo strip', label: 'Photo strip heading', limit: 90, fallback: 'Life between the lines.' },
    home_photos_link: { page: 'Home', section: 'Photo strip', label: 'All photographs link', limit: 60, fallback: 'All photographs' },
    home_photos_story_link: { page: 'Home', section: 'Photo strip', label: 'Photo story link', limit: 60, fallback: 'Read the story' },
    home_photos_hint: { page: 'Home', section: 'Photo strip', label: 'Photo strip navigation hint', limit: 60, fallback: 'Drag or swipe' },
    about_title: { page: 'About Us', label: 'Page heading', limit: 90, fallback: 'About Us' },
    about_intro: { page: 'About Us', label: 'Introduction', limit: 320, fallback: config.aboutHeading || '' },
    about_body: { page: 'About Us', label: 'Welcome letter', limit: 2400, paragraphs: true, fallback: (config.aboutParagraphs || []).join('\n\n') },
    about_postcard_place: { page: 'About Us', label: 'Postcard place', limit: 40, fallback: 'San Diego' },
    about_sign: { page: 'About Us', label: 'Postcard signature', limit: 80, fallback: 'with love, the two of us' },
    about_family_eyebrow: { page: 'About Us', label: 'Family album small heading', limit: 60, fallback: 'The ones we love most' },
    about_family_heading: { page: 'About Us', label: 'Family album heading', limit: 90, fallback: 'Our family' },
    about_closing: { page: 'About Us', label: 'Family album closing', limit: 320, fallback: config.familyClosing || '' },
    journey_title: { page: 'The Journey', label: 'Page heading', limit: 90, fallback: 'The Journey' },
    journey_intro: { page: 'The Journey', label: 'Introduction', limit: 320, fallback: 'Begin with the calling, revisit a year, or explore the latest stories.' },
    photos_title: { page: 'Photos', label: 'Page heading', limit: 90, fallback: 'Our Photographs' },
    photos_intro: { page: 'Photos', label: 'Introduction', limit: 320, fallback: 'The people, places, and everyday moments along the way.' },
    footer_note: { page: 'Footer', label: 'Footer description', limit: 180, fallback: 'A journey of faith, service, and becoming.' }
  };
  const table = 'journal_site_copy';

  async function read(db) {
    const { data, error } = await db.from(table).select('key, value');
    if (error) throw error;
    return new Map(data.map(({ key, value }) => [key, value]));
  }

  async function save(db, changes) {
    const rows = [...changes].map(([key, value]) => ({ key, value }));
    const { error } = await db.from(table).upsert(rows, { onConflict: 'key' });
    if (error) throw error;
  }

  function apply(values, originals) {
    for (const target of document.querySelectorAll('[data-site-copy]')) {
      const key = target.dataset.siteCopy;
      const value = values.get(key);
      if (!Object.hasOwn(fields, key)) continue;
      if (!value || value === fields[key].fallback) {
        if (originals?.has(target)) {
          target.replaceChildren(...originals.get(target));
          originals.delete(target);
        }
        continue;
      }
      if (originals && !originals.has(target)) originals.set(target, [...target.childNodes]);
      if (fields[key].paragraphs) {
        const paragraphs = value.split(/\n\s*\n/).map(text => {
          const paragraph = document.createElement('p');
          paragraph.textContent = text;
          return paragraph;
        });
        target.replaceChildren(...paragraphs);
      } else {
        target.textContent = value;
      }
    }
  }

  function forPreview() {
    const originals = new WeakMap();
    return values => apply(values, originals);
  }

  return { fields, read, save, apply, forPreview };
})();
