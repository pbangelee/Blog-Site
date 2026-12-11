window.JournalSitePhotoEditor = (() => {
  const photos = window.JournalSitePhotos;
  const config = window.JOURNAL_CONFIG;
  const defaults = {
    home: { src: `${config.heroPhoto || 'images/hero/home'}-900.webp`, alt: config.welcomePhotoAlt },
    about: { src: config.aboutPhoto, alt: config.aboutPhotoAlt }
  };
  const controls = [...document.querySelectorAll('[data-photo-slot]')];
  const tools = document.querySelector('#site-photo-tools');
  const retry = document.querySelector('#retry-site-photos');
  const status = document.querySelector('#site-photo-status');
  let rows;
  let session = 0;

  async function updatePreview(db, form) {
    const slot = form.dataset.photoSlot;
    const row = rows.get(slot);
    const image = form.querySelector('img');
    const activeSession = session;
    form.reset();
    form.elements.alt.value = row?.alt || defaults[slot].alt || '';
    form.querySelector('[data-reset-photo]').hidden = !row;
    image.alt = defaults[slot].alt || '';
    image.src = defaults[slot].src;
    if (!row) return;
    try {
      const source = await photos.signedUrl(db, row.path);
      if (session !== activeSession) return;
      image.alt = row.alt;
      image.src = source;
    } catch (_) {
      // Leave the bundled photo visible when the remote preview is unavailable.
    }
  }

  function reset() {
    session++;
    rows = undefined;
    controls.forEach(form => form.reset());
    tools.hidden = true;
    retry.hidden = true;
    status.textContent = '';
  }

  async function load(db) {
    if (rows) return;
    const activeSession = session;
    retry.hidden = true;
    status.textContent = 'Loading site photos…';
    try {
      const saved = await photos.list(db);
      if (session !== activeSession) return;
      rows = new Map(saved.map(row => [row.slot, row]));
      await Promise.all(controls.map(form => updatePreview(db, form)));
      if (session !== activeSession) return;
      tools.hidden = false;
      status.textContent = '';
    } catch (error) {
      if (session !== activeSession) return;
      status.textContent = ['42P01', 'PGRST205'].includes(error.code)
        ? 'Site photos need a one-time database update. Run backend/upgrade-site-photos.sql in Supabase.'
        : 'Site photos could not load. Please try again.';
      retry.hidden = false;
    }
  }

  function bind(guard, connection, compress) {
    retry.onclick = () => guard(() => load(connection()));
    for (const form of controls) {
      const slot = form.dataset.photoSlot;
      form.elements.photo.onchange = () => {
        const previousAlt = rows.get(slot)?.alt || defaults[slot].alt;
        if (form.elements.photo.files.length && form.elements.alt.value === previousAlt) {
          form.elements.alt.value = '';
        }
      };
      form.onsubmit = event => {
        event.preventDefault();
        guard(async () => {
          const previous = rows.get(slot);
          const selected = form.elements.photo.files[0];
          const alt = form.elements.alt.value.trim();
          if (!selected && !previous) throw new Error('Choose a replacement photo first.');
          if (!alt) throw new Error('Enter a short description of the photo.');
          const activeSession = session;
          status.textContent = 'Preparing your photo…';
          try {
            const image = selected ? await compress(selected, { maxEdge: 1600, quality: .8 }) : null;
            if (image?.size > 1500000) throw new Error('This photo is still too large after resizing. Try a smaller file.');
            if (session !== activeSession) return;
            const db = connection();
            const saved = await photos.save(db, slot, previous, alt, image);
            if (session !== activeSession) return;
            rows.set(slot, saved);
            await updatePreview(db, form);
            if (session === activeSession) status.textContent = 'Your photo is live on the journal.';
          } catch (error) {
            if (session === activeSession) status.textContent = error.message || 'The photo could not be saved. Try again.';
          }
        });
      };

      form.querySelector('[data-reset-photo]').onclick = () => guard(async () => {
        const previous = rows.get(slot);
        if (!previous) return;
        const activeSession = session;
        const db = connection();
        try {
          await photos.restore(db, previous);
          if (session !== activeSession) return;
          rows.delete(slot);
          await updatePreview(db, form);
          if (session === activeSession) status.textContent = 'The original photo is back on the journal.';
        } catch (error) {
          if (session === activeSession) status.textContent = error.message || 'The original photo could not be restored. Try again.';
        }
      });
    }
  }

  return { bind, load, reset };
})();
