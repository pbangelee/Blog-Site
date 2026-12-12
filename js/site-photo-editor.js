window.JournalSitePhotoEditor = (() => {
  const photos = window.JournalSitePhotos;
  const config = window.JOURNAL_CONFIG;
  const familyPhotos = window.JOURNAL_FAMILY_PHOTOS || [];
  const defaults = {
    home: { src: `${config.heroPhoto || 'images/hero/home'}-900.webp`, alt: config.welcomePhotoAlt },
    about: { src: config.aboutPhoto, alt: config.aboutPhotoAlt },
    ...Object.fromEntries(familyPhotos.map(photo => [photo.id, { src: photo.thumb, alt: photo.alt }]))
  };
  const pageForms = [...document.querySelectorAll('[data-photo-slot]')];
  const tools = document.querySelector('#site-photo-tools');
  const areas = () => document.querySelectorAll('[data-photo-area]');
  const cardPreviews = new Map();
  const album = document.querySelector('#site-family-photo-groups');
  const template = document.querySelector('#site-family-photo-form');
  const retry = document.querySelector('#retry-site-photos');
  const status = document.querySelector('#site-photo-status');
  const publishedDuringPreview = new Map();
  const draftFiles = new Map();
  let rows;
  let session = 0;

  async function updatePreview(db, form) {
    const slot = form.dataset.photoSlot;
    const row = rows.get(slot);
    const image = form.querySelector('img');
    const activeSession = session;
    form.reset();
    releaseCardPreview(slot);
    form.elements.alt.value = savedAlt(slot);
    syncCard(form);
    form.querySelector('[data-reset-photo]').hidden = !row?.path || !defaults[slot] || row.hidden;
    const visibility = form.querySelector('[data-toggle-album-photo]');
    if (visibility) {
      visibility.hidden = form.hasAttribute('data-new-album-photo');
      visibility.textContent = row?.hidden ? 'Put back in album' : 'Remove from album';
      form.classList.toggle('is-removed', Boolean(row?.hidden));
    }
    image.alt = savedAlt(slot);
    if (defaults[slot]?.src) image.src = defaults[slot].src;
    else image.removeAttribute('src');
    if (!row?.path) return;
    try {
      const source = await photos.signedUrl(db, row.path);
      if (session !== activeSession || rows.get(slot) !== row) return;
      image.alt = row.alt;
      image.src = source;
    } catch (_) {
      // Leave the bundled photo visible when the remote preview is unavailable.
    }
  }

  function savedAlt(slot) {
    return rows?.get(slot)?.alt || defaults[slot]?.alt || '';
  }

  function releaseCardPreview(slot) {
    const url = cardPreviews.get(slot);
    if (url) URL.revokeObjectURL(url);
    cardPreviews.delete(slot);
  }

  // Show what is about to change on the card itself, and only offer Save when something did.
  function syncCard(form) {
    const file = form.elements.photo.files[0];
    const altChanged = form.elements.alt.value.trim() !== savedAlt(form.dataset.photoSlot);
    const changed = Boolean(file) || altChanged;
    form.classList.toggle('is-edited', changed);
    form.querySelector('[data-save-photo]').setAttribute('aria-disabled', String(!changed));
    form.querySelector('[data-cancel-photo]').hidden = !changed && !form.hasAttribute('data-new-album-photo');
    form.querySelector('[data-photo-badge]').hidden = !file;
  }

  function updateCounts() {
    for (const group of window.JournalFamilyPhotos.groups(rows)) {
      const count = album.querySelector(`[data-album-group="${group.id}"] .album-group-count`);
      if (count) count.textContent = `${group.photos.length} ${group.photos.length === 1 ? 'photo' : 'photos'}`;
    }
  }

  function addCard(db, grid, item, heading, isNew = false) {
    const form = template.content.firstElementChild.cloneNode(true);
    form.dataset.photoSlot = item.id;
    form.querySelector('h3').textContent = heading;
    if (isNew) {
      form.dataset.newAlbumPhoto = '';
      form.querySelector('[data-cancel-photo]').textContent = 'Cancel new photo';
      form.querySelector('[data-photo-action-label]').textContent = 'Choose photo';
    }
    grid.append(form);
    updatePreview(db, form);
    return form;
  }

  function renderFamily(db) {
    for (const group of window.JournalFamilyPhotos.groups(rows, { includeHidden: true })) {
      const details = document.createElement('details');
      details.dataset.albumGroup = group.id;
      const summary = document.createElement('summary');
      const grid = document.createElement('div');
      const add = document.createElement('button');
      add.type = 'button';
      add.className = 'v-btn album-add-photo';
      add.textContent = 'Add photo';
      add.setAttribute('aria-label', `Add photo to ${group.title}`);
      summary.innerHTML = '<span class="album-group-title"></span><span class="album-group-count"></span>';
      summary.querySelector('.album-group-title').textContent = group.title;
      grid.className = 'site-photo-grid album-grid';
      details.append(summary, add, grid);
      details.addEventListener('toggle', () => {
        if (!details.open || grid.dataset.ready || !rows) return;
        grid.dataset.ready = 'true';
        group.photos.forEach((photo, index) => addCard(db, grid, photo, `Photo ${index + 1}`));
      });
      add.onclick = () => {
        const form = grid.querySelector('[data-new-album-photo]') || addCard(db, grid, { id: `album-${crypto.randomUUID()}` }, 'New photo', true);
        form.elements.photo.focus();
      };
      album.append(details);
    }
    updateCounts();
  }

  function reset() {
    session++;
    rows = undefined;
    publishedDuringPreview.clear();
    releaseDraftFiles();
    for (const slot of [...cardPreviews.keys()]) releaseCardPreview(slot);
    pageForms.forEach(form => { form.reset(); syncCard(form); });
    album.replaceChildren();
    areas().forEach(area => { area.hidden = true; });
    retry.hidden = true;
    status.textContent = '';
  }

  function releaseDraftFiles() {
    for (const draft of draftFiles.values()) URL.revokeObjectURL(draft.src);
    draftFiles.clear();
  }

  function previewValues() {
    const values = new Map(publishedDuringPreview);
    if (!rows) return values;
    for (const form of tools.querySelectorAll('[data-photo-slot]')) {
      const slot = form.dataset.photoSlot;
      const row = rows.get(slot);
      if (row?.hidden) continue;
      const file = form.elements.photo.files[0];
      const alt = form.elements.alt.value.trim();
      let draft = draftFiles.get(slot);
      if (draft && draft.file !== file) {
        URL.revokeObjectURL(draft.src);
        draftFiles.delete(slot);
        draft = undefined;
      }
      if (file && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 10485760) {
        if (!draft) {
          draft = { file, src: URL.createObjectURL(file) };
          draftFiles.set(slot, draft);
        }
        values.set(slot, { src: draft.src, alt: alt || 'Selected photo' });
      } else if (alt && alt !== (row?.alt || defaults[slot]?.alt)) {
        values.set(slot, { path: row?.path, alt });
      }
    }
    return values;
  }

  async function load(db) {
    if (rows) return;
    const activeSession = session;
    retry.hidden = true;
    status.textContent = 'Loading your site photos…';
    try {
      const saved = await photos.list(db);
      if (session !== activeSession) return;
      rows = new Map(saved.map(row => [row.slot, row]));
      renderFamily(db);
      await Promise.all(pageForms.map(form => updatePreview(db, form)));
      if (session !== activeSession) return;
      areas().forEach(area => { area.hidden = false; });
      status.textContent = '';
    } catch (error) {
      if (session !== activeSession) return;
      status.textContent = ['42P01', 'PGRST205'].includes(error.code)
        ? 'Changing site photos needs a one-time database update. Run backend/upgrade-site-photos.sql in Supabase.'
        : 'Your site photos could not load.';
      retry.hidden = false;
    }
  }

  function bind(guard, connection, compress) {
    retry.onclick = () => guard(() => load(connection()));
    tools.addEventListener('change', event => {
      if (!event.target.matches('input[name=photo]')) return;
      const form = event.target.form;
      const slot = form.dataset.photoSlot;
      const previousAlt = rows.get(slot)?.alt || defaults[slot]?.alt;
      if (event.target.files.length && form.elements.alt.value === previousAlt) {
        form.elements.alt.value = '';
      }
      releaseCardPreview(slot);
      const file = event.target.files[0];
      const result = form.querySelector('[data-photo-result]');
      if (result) result.textContent = '';
      if (file) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          event.target.value = '';
          if (result) result.textContent = 'Choose a JPEG, PNG or WebP photo.';
        } else {
          const url = URL.createObjectURL(file);
          cardPreviews.set(slot, url);
          form.querySelector('img').src = url;
          if (!form.elements.alt.value) form.elements.alt.focus();
        }
      }
      syncCard(form);
    });

    tools.addEventListener('input', event => {
      if (event.target.name === 'alt' && event.target.form?.dataset.photoSlot) syncCard(event.target.form);
    });

    tools.addEventListener('submit', event => {
      const form = event.target;
      const slot = form.dataset.photoSlot;
      if (!slot) return;
      event.preventDefault();
      guard(async () => {
        const previous = rows.get(slot);
        const selected = form.elements.photo.files[0];
        const alt = form.elements.alt.value.trim();
        const result = form.querySelector('[data-photo-result]') || status;
        const activeSession = session;
        if (!form.classList.contains('is-edited')) return;
        result.textContent = selected ? 'Preparing and uploading your photo…' : 'Saving…';
        form.querySelector('[data-save-photo]').setAttribute('aria-disabled', 'true');
        try {
          if (!selected && !previous?.path) throw new Error('Choose a replacement photo first.');
          if (!alt) throw new Error('Enter a short description of the photo.');
          const image = selected ? await compress(selected, { maxEdge: 1600, quality: .8 }) : null;
          if (image?.size > 1500000) throw new Error('This photo is still too large after resizing. Try a smaller file.');
          if (session !== activeSession) return;
          const db = connection();
          const isNew = form.hasAttribute('data-new-album-photo');
          const albumGroup = isNew ? form.closest('[data-album-group]').dataset.albumGroup : null;
          const saved = await photos.save(db, slot, previous, alt, image, albumGroup);
          if (session !== activeSession) return;
          rows.set(slot, saved);
          if (isNew) {
            form.removeAttribute('data-new-album-photo');
            form.querySelector('h3').textContent = `Photo ${form.parentElement.querySelectorAll('form').length}`;
            form.querySelector('[data-photo-action-label]').textContent = 'Replace';
            updateCounts();
            window.JournalSitePreview?.reloadAlbum?.(slot);
          }
          publishedDuringPreview.set(slot, saved);
          await updatePreview(db, form);
          window.JournalSitePreview?.refresh();
          if (session === activeSession) result.textContent = 'Saved. Your photo is live on the journal.';
        } catch (error) {
          if (session === activeSession) {
            result.textContent = error.message || 'The photo could not be saved. Try again.';
            syncCard(form);
          }
        }
      });
    });

    tools.addEventListener('click', event => {
      const cancel = event.target.closest('[data-cancel-photo]');
      if (cancel) {
        const form = cancel.form;
        if (form.hasAttribute('data-new-album-photo')) {
          const group = form.closest('[data-album-group]');
          releaseCardPreview(form.dataset.photoSlot);
          form.remove();
          group.querySelector('.album-add-photo').focus();
          window.JournalSitePreview?.refresh();
          return;
        }
        const result = form.querySelector('[data-photo-result]');
        if (result) result.textContent = '';
        updatePreview(connection(), form);
        window.JournalSitePreview?.refresh();
        return;
      }
      const visibility = event.target.closest('[data-toggle-album-photo]');
      if (visibility) {
        const form = visibility.form;
        const slot = form.dataset.photoSlot;
        const previous = rows.get(slot);
        const hidden = !previous?.hidden;
        guard(async () => {
          const result = form.querySelector('[data-photo-result]');
          const activeSession = session;
          try {
            const db = connection();
            const saved = await photos.setHidden(db, slot, previous, hidden, savedAlt(slot));
            if (session !== activeSession) return;
            if (saved) rows.set(slot, saved);
            else rows.delete(slot);
            if (!hidden && saved?.path) publishedDuringPreview.set(slot, saved);
            else publishedDuringPreview.delete(slot);
            updateCounts();
            window.JournalSitePreview?.reloadAlbum?.(hidden ? null : slot);
            await updatePreview(db, form);
            if (session === activeSession) result.textContent = hidden ? 'Removed from the public album.' : 'Back in the public album.';
          } catch (error) {
            if (session === activeSession) result.textContent = error.message || 'Could not update the album. Try again.';
          }
        });
        return;
      }
      const button = event.target.closest('[data-reset-photo]');
      if (!button) return;
      const form = button.form;
      if (!confirm('Put the original photo back on the journal? Your replacement will be removed.')) return;
      guard(async () => {
        const slot = form.dataset.photoSlot;
        const previous = rows.get(slot);
        if (!previous) return;
        const result = form.querySelector('[data-photo-result]') || status;
        const activeSession = session;
        const db = connection();
        try {
          await photos.restore(db, previous);
          if (session !== activeSession) return;
          rows.delete(slot);
          publishedDuringPreview.set(slot, {});
          await updatePreview(db, form);
          window.JournalSitePreview?.refresh();
          if (session === activeSession) result.textContent = 'The original photo is back on the journal.';
        } catch (error) {
          if (session === activeSession) result.textContent = error.message || 'The original photo could not be restored. Try again.';
        }
      });
    });
  }

  return { bind, load, reset, previewValues, releaseDraftFiles };
})();
