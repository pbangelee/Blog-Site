/* Live display of Writing Room form values. Drafts stay in this browser tab. */
window.JournalSitePreview = (() => {
  const panel = document.querySelector('#site-content-preview');
  const frame = document.querySelector('#site-preview-frame');
  const stage = document.querySelector('#site-preview-stage');
  const pagePicker = document.querySelector('#site-preview-page');
  const fieldBadge = document.querySelector('#site-preview-field');
  const layout = document.querySelector('#site-editor-layout');
  const toggles = [...layout.querySelectorAll('[data-toggle-site-preview]')];
  const pages = { Home: 'index.html', 'About Us': 'about.html', 'The Journey': 'chapters.html', Photos: 'gallery.html' };
  let page;
  let focus;
  let activeText;
  let mode = 'phone';
  let queued = false;
  let tabPage = 'Home';

  function setToggles(open) {
    toggles.forEach(toggle => {
      toggle.setAttribute('aria-expanded', String(open));
      const label = toggle.querySelector('[data-preview-label]');
      if (label) label.textContent = open ? 'Hide preview' : 'Show preview';
    });
  }

  function resize() {
    if (panel.hidden) return;
    const width = mode === 'phone' ? 390 : 1120;
    const scale = Math.min(1, stage.clientWidth / width);
    if (!scale) return;
    const height = Math.round((stage.clientHeight || 500) / scale);
    frame.style.width = `${width}px`;
    frame.style.height = `${height}px`;
    frame.style.transform = `scale(${scale})`;
    frame.style.marginLeft = `${Math.round((stage.clientWidth - width * scale) / 2)}px`;
  }

  function refresh() {
    if (panel.hidden || queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!panel.hidden) frame.contentWindow?.dispatchEvent(new Event('site-preview-change'));
    });
  }

  function choose(next) {
    if (!Object.hasOwn(pages, next)) return;
    pagePicker.value = next;
    if (page !== next) {
      page = next;
      frame.src = `${pages[next]}?preview=site-content&v=word-focus`;
    }
    refresh();
  }

  function targetFor(input) {
    const slot = input.closest('[data-photo-slot]')?.dataset.photoSlot;
    if (slot) return { type: 'photo', key: slot, page: slot === 'home' ? 'Home' : 'About Us' };
    if (!input.closest('[data-text-area]')) return null;
    const field = window.JournalSiteCopy.fields[input.name];
    return field && { type: 'text', key: input.name, page: field.page };
  }

  function markText(target) {
    activeText = target?.type === 'text' ? target.key : undefined;
    const field = activeText && window.JournalSiteCopy.fields[activeText];
    fieldBadge.hidden = !field;
    fieldBadge.textContent = field ? field.label : '';
  }

  function close() {
    panel.hidden = true;
    markText(null);
    page = undefined;
    frame.removeAttribute('src');
    window.JournalSitePhotoEditor.releaseDraftFiles();
    setToggles(false);
  }

  function open(button = toggles[0]) {
    if (!panel.hidden) return;
    opener = button;
    panel.hidden = false;
    setToggles(true);
    focus = lastTarget?.page === tabPage ? lastTarget : null;
    markText(focus);
    choose(tabPage === 'Footer' ? 'Home' : tabPage);
    resize();
  }

  // The page tabs in the editor steer the preview too.
  function show(next) {
    tabPage = next;
    focus = null;
    markText(null);
    if (!panel.hidden && next !== 'Footer') choose(next);
    else refresh();
  }

  let opener;
  let lastTarget;
  for (const button of toggles) {
    button.onclick = () => {
      if (!panel.hidden) {
        close();
        return;
      }
      open(button);
      if (matchMedia('(max-width: 900px)').matches) panel.scrollIntoView({ block: 'start' });
    };
  }

  layout.addEventListener('focusin', event => {
    const target = targetFor(event.target);
    if (!target) return;
    lastTarget = target;
    if (panel.hidden) return;
    focus = target;
    markText(target);
    choose(target.page === 'Footer' ? page || 'Home' : target.page);
  });
  for (const event of ['input', 'change']) {
    layout.addEventListener(event, e => {
      const target = targetFor(e.target);
      if (!target || panel.hidden) return;
      if (target.type === 'text' && activeText !== target.key) {
        lastTarget = focus = target;
        markText(target);
        choose(target.page === 'Footer' ? page || 'Home' : target.page);
      } else {
        refresh();
      }
    });
  }
  pagePicker.onchange = () => {
    focus = null;
    markText(null);
    choose(pagePicker.value);
  };
  panel.querySelector('[data-close-site-preview]').onclick = () => {
    close();
    opener?.focus();
  };
  panel.querySelectorAll('[data-site-preview-size]').forEach(button => {
    button.onclick = () => {
      mode = button.dataset.sitePreviewSize;
      panel.querySelectorAll('[data-site-preview-size]').forEach(choice => {
        choice.setAttribute('aria-pressed', String(choice === button));
      });
      resize();
    };
  });
  frame.addEventListener('load', refresh);
  new ResizeObserver(resize).observe(stage);

  function matches(candidate) {
    return !panel.hidden && frame.contentWindow === candidate;
  }

  function draft(candidate) {
    if (!matches(candidate)) return null;
    return {
      text: window.JournalSiteTextEditor.previewValues(),
      photos: window.JournalSitePhotoEditor.previewValues(),
      focus,
      activeText
    };
  }

  function focused(candidate, target) {
    if (matches(candidate) && focus === target) focus = null;
  }

  function reloadAlbum(slot) {
    if (panel.hidden) return;
    focus = slot ? { type: 'photo', key: slot, page: 'About Us' } : null;
    markText(null);
    page = undefined;
    choose('About Us');
  }

  return { open, close, show, matches, draft, focused, refresh, reloadAlbum };
})();
