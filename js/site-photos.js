window.JournalSitePhotos = (() => {
  const table = 'journal_site_photos';
  const bucket = db => db.storage.from('journal-site-photos');
  const columns = 'slot, path, alt';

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

  async function save(db, slot, previous, alt, photo) {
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

    const row = { slot, path: uploaded || previous.path, alt };
    try {
      const query = previous
        ? db.from(table).update(row).eq('slot', slot).eq('path', previous.path).eq('alt', previous.alt)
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

  async function restore(db, previous) {
    const { data, error } = await db.from(table).delete()
      .eq('slot', previous.slot).eq('path', previous.path).eq('alt', previous.alt)
      .select('slot').maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('This photo changed in another tab. Refresh the Writing Room and try again.');
    await discardIfUnused(db, previous.path);
  }

  async function apply(db) {
    const target = document.querySelector('img[data-site-photo]');
    if (!target) return;
    const { data, error } = await db.from(table).select(columns)
      .eq('slot', target.dataset.sitePhoto).maybeSingle();
    if (error || !data) return;
    const source = await signedUrl(db, data.path);
    const replacement = new Image();
    replacement.fetchPriority = target.fetchPriority;
    replacement.src = source;
    await replacement.decode();
    if (!target.isConnected) return;
    target.src = source;
    target.removeAttribute('srcset');
    target.removeAttribute('sizes');
    target.alt = data.alt;
  }

  return { signedUrl, list, save, restore, apply };
})();
