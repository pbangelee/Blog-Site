/* Words on the public pages. Fields are placed under their page in the Site pages tab;
   one save bar publishes every changed field at once. */
window.JournalSiteTextEditor = (() => {
  const copy = window.JournalSiteCopy;
  const features = window.JournalHomeFeatureEditor;
  let publishedEntries;
  const form = document.querySelector('#site-text-form');
  const status = document.querySelector('#site-text-status');
  const retry = document.querySelector('#retry-site-text');
  const bar = document.querySelector('#site-save-bar');
  const summary = document.querySelector('#site-save-summary');
  const saveButton = document.querySelector('#site-text-save');
  const discardButton = document.querySelector('#site-text-discard');
  const inputs = new Map();
  let baseline;
  let saving = false;

  const areaFor = page => document.querySelector(`[data-text-area="${CSS.escape(page)}"]`);
  const savedValue = key => baseline?.get(key) || copy.fields[key].fallback;

  function draw(values) {
    clearFields();
    const sections = new Map();
    for (const [key, field] of Object.entries(copy.fields)) {
      const area = areaFor(field.page);
      if (!area) continue;
      const wrap = document.createElement('div');
      wrap.className = 'text-field';
      wrap.dataset.textField = key;

      const label = document.createElement('label');
      label.htmlFor = `site-copy-${key}`;
      label.textContent = field.label;

      const input = document.createElement(field.limit > 180 ? 'textarea' : 'input');
      input.id = `site-copy-${key}`;
      input.name = key;
      input.maxLength = field.limit;
      input.setAttribute('form', form.id);
      if (input.tagName === 'TEXTAREA') input.rows = field.paragraphs ? 9 : 3;
      input.value = values.get(key) || field.fallback;

      const foot = document.createElement('div');
      foot.className = 'text-field-foot';
      const note = document.createElement('span');
      note.className = 'text-field-note';
      const restore = document.createElement('button');
      restore.type = 'button';
      restore.className = 'text-button';
      restore.textContent = 'Use original wording';
      restore.onclick = () => {
        input.value = field.fallback;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.focus();
      };
      const count = document.createElement('span');
      count.className = 'text-field-count';
      foot.append(note, restore, count);

      wrap.append(label, input, foot);
      if (field.section) {
        if (!sections.has(field.section)) {
          const section = document.createElement('fieldset');
          section.className = 'home-word-group';
          const title = document.createElement('legend');
          title.textContent = field.section;
          section.append(title);
          area.append(section);
          sections.set(field.section, section);
        }
        sections.get(field.section).append(wrap);
      } else {
        area.append(wrap);
      }
      inputs.set(key, { input, wrap, note, restore, count });
      input.addEventListener('input', () => { markField(key); updateBar(); });
      if (input.tagName === 'INPUT') {
        // Enter in a one-line field should not publish to the journal by surprise.
        input.addEventListener('keydown', event => { if (event.key === 'Enter') event.preventDefault(); });
      }
      markField(key);
    }
    features?.draw(values, publishedEntries?.() || [], () => {
      updateBar();
      window.JournalSitePreview?.refresh();
    });
    form.hidden = false;
    bar.hidden = false;
    updateBar();
  }

  function markField(key) {
    const { input, wrap, note, restore, count } = inputs.get(key);
    const field = copy.fields[key];
    const value = input.value.trim() || field.fallback;
    const edited = value !== savedValue(key);
    wrap.classList.toggle('is-edited', edited);
    note.textContent = edited ? 'Not saved yet' : '';
    restore.hidden = value === field.fallback;
    const left = field.limit - input.value.length;
    count.textContent = left <= Math.max(20, field.limit * .1) ? `${left} characters left` : '';
    note.parentElement.hidden = !note.textContent && restore.hidden && !count.textContent;
  }

  function changes() {
    const changed = new Map();
    if (!baseline) return changed;
    for (const [key, { input }] of inputs) {
      const fallback = copy.fields[key].fallback;
      const after = input.value.trim() || fallback;
      if (after !== savedValue(key)) changed.set(key, after === fallback ? '' : after);
    }
    for (const [key, value] of features?.values() || []) {
      if (value !== (baseline.get(key) || '')) changed.set(key, value);
    }
    return changed;
  }

  function updateBar(message) {
    const pending = changes().size;
    bar.classList.toggle('has-changes', pending > 0);
    saveButton.setAttribute('aria-disabled', String(saving || pending === 0));
    discardButton.hidden = pending === 0 || saving;
    summary.textContent = message || (pending
      ? `${pending} ${pending === 1 ? 'change' : 'changes'} not saved yet`
      : 'All page changes are saved.');
    // Each page tab shows a dot when it holds unsaved words.
    document.querySelectorAll('[data-site-page-tab]').forEach(tab => {
      const page = tab.dataset.sitePageTab;
      const has = [...changes().keys()].some(key => (copy.fields[key]?.page || 'Home') === page);
      tab.classList.toggle('has-changes', has);
    });
  }

  function clearFields() {
    document.querySelectorAll('.home-word-group').forEach(section => section.remove());
    for (const { wrap } of inputs.values()) wrap.remove();
    inputs.clear();
  }

  function reset() {
    baseline = undefined;
    clearFields();
    features?.reset();
    form.hidden = true;
    bar.hidden = true;
    retry.hidden = true;
    status.textContent = '';
    document.querySelectorAll('[data-site-page-tab]').forEach(tab => tab.classList.remove('has-changes'));
  }

  function previewValues() {
    return new Map([...inputs].map(([key, { input }]) => [key, input.value.trim()]).concat([...(features?.values() || [])]));
  }

  async function load(db) {
    if (baseline) return;
    retry.hidden = true;
    status.textContent = 'Loading the words on your pages…';
    try {
      baseline = await copy.read(db);
      draw(baseline);
      window.JournalSitePreview?.refresh();
      status.textContent = '';
    } catch (error) {
      status.textContent = ['42P01', 'PGRST205'].includes(error.code)
        ? 'Editing page words needs a one-time database update. Run backend/upgrade-site-copy.sql in Supabase.'
        : 'The words on your pages could not load.';
      retry.hidden = false;
    }
  }

  function bind(guard, connection, getPublishedEntries) {
    publishedEntries = getPublishedEntries;
    retry.onclick = () => guard(() => load(connection()));
    discardButton.onclick = () => {
      if (!confirm('Discard your unsaved page changes?')) return;
      draw(baseline);
      window.JournalSitePreview?.refresh();
    };
    form.onsubmit = event => {
      event.preventDefault();
      guard(async () => {
        const updates = changes();
        if (!updates.size || saving) return updateBar();
        saving = true;
        updateBar('Saving…');
        try {
          await copy.save(connection(), updates);
          for (const [key, value] of updates) {
            baseline.set(key, value);
            const field = inputs.get(key);
            if (field) field.input.value = value || copy.fields[key].fallback;
          }
          inputs.forEach((_, key) => markField(key));
          saving = false;
          updateBar('Saved. Your changes are live on the journal.');
          window.JournalSitePreview?.refresh();
        } catch (_) {
          saving = false;
          updateBar('Those changes could not be saved. Your edits are still here, so try again.');
        }
      });
    };
  }

  return { bind, load, reset, previewValues, dirty: () => changes().size > 0 };
})();
