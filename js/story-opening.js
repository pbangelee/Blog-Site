/* Runs as soon as the story outline exists, before the rest of the page's scripts.
   Fills in the title, date and photo we already know, so readers don't wait for them. */
(() => {
  const outline = document.querySelector('.story-loading');
  const id = new URLSearchParams(location.search).get('id');
  if (!outline || !id) return;
  const own = (list) => list && Object.hasOwn(list, id) ? list[id] : null;
  let recent = null;
  try {
    const saved = JSON.parse(sessionStorage.getItem('atw-story-openings') || 'null');
    if (saved && Date.now() - saved.at < 40 * 60000) recent = own(saved.stories);
  } catch (_) { /* Private browsing: the saved previews below still work. */ }
  const known = own(window.STORY_PREVIEWS);
  const story = { ...known, ...recent };
  if (!story.title) return;

  const text = (selector, value) => {
    const target = outline.querySelector(selector);
    if (value) target.textContent = value; else target.remove();
  };
  const date = story.date ? new Date(story.date + 'T12:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '';
  text('.reading-label', story.minutes ? `From the journal / ${story.minutes} MIN READ` : 'From the journal');
  text('.meta', [story.section, date].filter(Boolean).join(' · '));
  text('h1', story.title);
  document.title = `${story.title} | Along the Way`;
  outline.classList.add('is-known');

  const photos = [recent?.photo, known?.blur].filter(Boolean).map(src => `url(${JSON.stringify(src)})`);
  if (photos.length) outline.querySelector('.story-loading-photo').style.backgroundImage = photos.join(',');
  else if (story.photo === false) outline.querySelector('.story-loading-photo').remove();
})();
