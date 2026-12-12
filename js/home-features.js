window.JournalHomeFeatures = (() => {
  const settings = {
    home_featured_tags: { title: 'Featured tags', automatic: 'All tags used in published stories', limit: 40 },
    home_featured_photos: { title: 'Featured photos', automatic: 'Latest 12 journal photos', limit: 12 }
  };

  function decode(value, limit) {
    if (value === 'hidden') return { mode: 'hidden', selected: [] };
    try {
      const parsed = JSON.parse(value || 'null');
      if (Array.isArray(parsed)) {
        const selected = [...new Set(parsed.filter(id => typeof id === 'string' && id))].slice(0, limit);
        return { mode: 'custom', selected };
      }
    } catch (_) { /* An invalid setting falls back to the automatic list. */ }
    return { mode: 'auto', selected: [] };
  }

  function choose(key, value, items, idOf) {
    const { mode, selected } = decode(value, settings[key].limit);
    if (mode === 'hidden') return [];
    if (mode === 'auto') return key === 'home_featured_photos' ? items.slice(0, 12) : items;
    const byId = new Map(items.map(item => [idOf(item), item]));
    return selected.map(id => byId.get(id)).filter(item => item !== undefined);
  }

  function photoIds(entry) {
    return [entry.cover, ...entry.body.flatMap(block =>
      block.type === 'photo' ? [block.id] : block.type === 'group' ? block.ids : [])];
  }

  return { settings, decode, choose, photoIds };
})();
