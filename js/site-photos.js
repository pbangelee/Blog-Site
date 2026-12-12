window.JournalSitePhotos = (() => {
  const table = 'journal_site_photos';
  const bucket = db => db.storage.from('journal-site-photos');
  const columns = 'slot, path, alt, album_group, hidden, added_at';

  async function signedUrl(db, path) {
    const { data, error } = await bucket(db).createSignedUrl(path, 3600);
    if (error) throw error;
    return data.signedUrl;
  }

  async function list(db) {
    const { data, error } = await db.from(table).select(columns);
    if (error) throw error;
    return data;
  }

  async function discardIfUnused(db, path) {
    // Storage policies protect active photos, including after uncertain network failures.
    await bucket(db).remove([path]).catch(() => {});
  }

  async function save(db, slot, previous, alt, photo, albumGroup = null) {
    let uploaded;
    if (photo) {
      uploaded = `${slot}/${crypto.randomUUID()}.jpg`;
      const { error } = await bucket(db).upload(uploaded, photo, {
        contentType: 'image/jpeg', cacheControl: '3600'
      });
      if (error) {
        await discardIfUnused(db, uploaded);
        throw error;
      }
    }

    const row = { slot, path: uploaded || previous?.path, alt, album_group: previous?.album_group || albumGroup };
    try {
      const query = previous
        ? matchCurrent(db.from(table).update(row), previous)
        : db.from(table).insert(row);
      const { data, error } = await query.select(columns).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('This photo changed in another tab. Refresh the Writing Room and try again.');
      if (previous && uploaded) await discardIfUnused(db, previous.path);
      return data;
    } catch (error) {
      if (uploaded) await discardIfUnused(db, uploaded);
      throw error;
    }
  }

  function matchCurrent(query, row) {
    const current = query.eq('slot', row.slot).eq('hidden', row.hidden).eq('alt', row.alt);
    return row.path ? current.eq('path', row.path) : current.is('path', null);
  }

  async function setHidden(db, slot, previous, hidden, originalAlt) {
    if (!hidden && previous && !previous.path) {
      await restore(db, previous);
      return null;
    }
    const query = previous
      ? matchCurrent(db.from(table).update({ hidden }), previous)
      : db.from(table).insert({ slot, hidden, alt: originalAlt, path: null });
    const { data, error } = await query.select(columns).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('This photo changed in another tab. Refresh the Writing Room and try again.');
    return data;
  }

  async function restore(db, previous) {
    const { data, error } = await matchCurrent(db.from(table).delete(), previous)
      .select('slot').maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('This photo changed in another tab. Refresh the Writing Room and try again.');
    if (previous.path) await discardIfUnused(db, previous.path);
  }

  function forReaders(connect, previewMode = false) {
    const requested = new WeakSet();
    const pending = new WeakMap();
    const signed = new Map();
    const originals = previewMode ? new WeakMap() : null;
    let preview = new Map();
    const replacements = Promise.resolve().then(async () => {
      const { data, error } = await connect().rpc('journal_site_photo_feed');
      if (error) throw error;
      return new Map(data.map(row => [row.slot, row]));
    }).catch(() => null);

    async function show(target, slot) {
      const request = Symbol(slot);
      pending.set(target, request);
      if (originals && originals.get(target)?.slot !== slot) {
        originals.set(target, {
          slot,
          attributes: ['src', 'srcset', 'sizes', 'alt'].map(name => [name, target.getAttribute(name)])
        });
      }
      try {
        const row = preview.get(slot) || (await replacements)?.get(slot);
        if (pending.get(target) !== request) return;
        const original = originals?.get(target);
        if (!row?.src && !row?.path) {
          original?.attributes.forEach(([name, value]) => {
            if (value === null) target.removeAttribute(name);
            else if (target.getAttribute(name) !== value) target.setAttribute(name, value);
          });
          if (target.alt && row?.alt) target.alt = row.alt;
          return;
        }
        if (!row.src && !signed.has(row.path)) {
          signed.set(row.path, signedUrl(connect(), row.path).catch(error => {
            signed.delete(row.path);
            throw error;
          }));
        }
        const source = row.src || await signed.get(row.path);
        if (pending.get(target) !== request) return;
        if (target.getAttribute('src') === source) {
          if (target.alt && row.alt) target.alt = row.alt;
          return;
        }
        const replacement = new Image();
        replacement.fetchPriority = target.fetchPriority;
        replacement.src = source;
        await replacement.decode();
        if (!target.isConnected || pending.get(target) !== request) return;
        target.src = source;
        target.removeAttribute('srcset');
        target.removeAttribute('sizes');
        if (target.alt && row.alt) target.alt = row.alt;
      } catch (_) {
        // Leave the bundled photo in view if its replacement cannot load.
      }
    }

    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        show(target, target.dataset.sitePhoto);
      }
    }, { rootMargin: '200px' }) : null;

    function apply() {
      for (const target of document.querySelectorAll('img[data-site-photo]')) {
        if (requested.has(target)) continue;
        requested.add(target);
        if (observer && target.loading === 'lazy') observer.observe(target);
        else show(target, target.dataset.sitePhoto);
      }
    }

    function setPreview(values) {
      const prior = preview;
      preview = values;
      for (const target of document.querySelectorAll('img[data-site-photo]')) {
        const slot = target.dataset.sitePhoto;
        const before = prior.get(slot);
        const after = values.get(slot);
        if (before?.src !== after?.src || before?.path !== after?.path || before?.alt !== after?.alt || !!before !== !!after) {
          show(target, slot);
        }
      }
    }

    return { apply, show, setPreview, rows: replacements };
  }

  return { signedUrl, list, save, restore, setHidden, forReaders };
})();
