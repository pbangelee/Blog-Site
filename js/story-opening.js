/* Runs as soon as the story outline exists, before the rest of the page's scripts.
   Fills in the title, date and photo as soon as they are known. */
(() => {
  const outline = document.querySelector('.story-loading');
  const id = new URLSearchParams(location.search).get('id');
  if (!outline || !id) return;

  function fill(story) {
    const text = (selector, value) => {
      const target = outline.querySelector(selector);
      if (value) target.textContent = value; else target.remove();
    };
    const date = story.date ? new Date(story.date + 'T12:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '';
    text('.reading-label', `From the journal / ${story.minutes} MIN READ`);
    text('.meta', [story.section, date].filter(Boolean).join(' · '));
    text('h1', story.title);
    document.title = `${story.title} | Along the Way`;
    outline.classList.add('is-known');
  }
  const frame = outline.querySelector('.story-loading-photo');

  try {
    const saved = JSON.parse(sessionStorage.getItem('atw-story-openings') || 'null');
    if (saved && Date.now() - saved.at < 40 * 60000 && Object.hasOwn(saved.stories, id)) {
      const story = saved.stories[id];
      fill(story);
      if (story.photo) frame.style.backgroundImage = `url(${JSON.stringify(story.photo)})`;
      else frame.remove();
      return;
    }
  } catch (_) { /* Private browsing: use the early request below. */ }

  window.storyEarly?.then(async story => {
    // The whole story may have arrived first.
    if (!story || !outline.isConnected) return;
    fill(story);
    outline.classList.add('is-filling');
    if (!story.hasPhoto) return frame.remove();
    const photo = await story.photo;
    if (!photo) return;
    window.storyEarlyPhoto = photo;
    const image = new Image();
    image.alt = '';
    image.src = photo.src;
    await image.decode();
    if (outline.isConnected) frame.append(image);
  }).catch(() => { /* The full story follows either way. */ });
})();
