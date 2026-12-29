/* Story page only, loaded first: asks for this one story's title and cover photo right away,
   while everything else is still downloading. Always current, because it reads the published story. */
(() => {
  const { supabaseUrl: url, publishableKey: key } = window.JOURNAL_CONFIG || {};
  const id = new URLSearchParams(location.search).get('id');
  if (!url || !key || !id) return;
  try { // Tapped from another page in this tab: js/story-opening.js already has it.
    const saved = JSON.parse(sessionStorage.getItem('atw-story-openings') || 'null');
    if (saved && Date.now() - saved.at < 40 * 60000 && Object.hasOwn(saved.stories, id)) return;
  } catch (_) { /* Private browsing: ask the database instead. */ }

  const ask = (path, options = {}) => fetch(url + path, { ...options, headers: { apikey: key, 'Content-Type': 'application/json' } })
    .then(reply => reply.ok ? reply.json() : null).catch(() => null);
  const sections = ask('/rest/v1/journal_journeys?select=id,title,start_date,end_date&order=sort_order');

  window.storyEarly = ask(`/rest/v1/journal_public_entries?select=*&id=eq.${encodeURIComponent(id)}`).then(async rows => {
    const row = rows?.[0];
    if (!row) return null;
    const cover = (row.photos || []).find(photo => photo.path === row.cover_path);
    const photo = cover && !cover.sample
      ? ask(`/storage/v1/object/sign/journal-photos/${cover.path.split('/').map(encodeURIComponent).join('/')}`, { method: 'POST', body: '{"expiresIn":3600}' })
        .then(signed => {
          if (!signed?.signedURL) return null;
          const src = `${url}/storage/v1${signed.signedURL}`;
          new Image().src = src;
          return { path: cover.path, src };
        })
      : null;
    const list = await sections || [];
    const section = row.journey_id
      ? list.find(item => item.id === row.journey_id)
      : list.find(item => item.start_date && item.end_date && row.entry_date >= item.start_date && row.entry_date < item.end_date);
    const words = (row.blocks?.length ? row.blocks : [{ type: 'text', text: row.content }])
      .filter(block => block.type === 'text').map(block => block.text || '').join(' ').trim().split(/\s+/).length;
    return { title: row.title, date: row.entry_date, section: section?.title, minutes: Math.max(1, Math.ceil(words / 200)), hasPhoto: Boolean(photo), photo };
  });
})();
