window.JournalSiteTextEditor = (() => {
  const copy = window.JournalSiteCopy;
  const form = document.querySelector('#site-text-form');
  const container = document.querySelector('#site-text-fields');
  const status = document.querySelector('#site-text-status');
  const retry = document.querySelector('#retry-site-text');
  const inputs = new Map();
  let baseline;

  function draw(values) {
    container.replaceChildren();
    inputs.clear();
    const groups = new Map();
    for (const [key, field] of Object.entries(copy.fields)) {
      if (!groups.has(field.page)) {
        const group = document.createElement('fieldset');
        const legend = document.createElement('legend');
        legend.textContent = field.page;
        group.append(legend);
        container.append(group);
        groups.set(field.page, group);
      }

      const label = document.createElement('label');
      label.textContent = field.label;
      const input = document.createElement(field.limit > 180 ? 'textarea' : 'input');
      input.name = key;
      input.maxLength = field.limit;
      if (input.tagName === 'TEXTAREA') input.rows = field.paragraphs ? 6 : 3;
      input.value = values.get(key) || field.fallback;
      label.append(input);
      groups.get(field.page).append(label);
      inputs.set(key, input);
    }
    form.hidden = false;
  }

  function changes() {
    const changed = new Map();
    if (!baseline) return changed;
    for (const [key, input] of inputs) {
      const fallback = copy.fields[key].fallback;
      const before = baseline.get(key) || fallback;
      const after = input.value.trim() || fallback;
      if (after !== before) changed.set(key, after === fallback ? '' : after);
    }
    return changed;
  }

  function reset() {
    baseline = undefined;
    inputs.clear();
    container.replaceChildren();
    form.hidden = true;
    retry.hidden = true;
    status.textContent = '';
  }

  function previewValues() {
    return new Map([...inputs].map(([key, input]) => [key, input.value.trim()]));
  }

  async function load(db) {
    if (baseline) return;
    retry.hidden = true;
    status.textContent = 'Loading site text…';
    try {
      baseline = await copy.read(db);
      draw(baseline);
      window.JournalSitePreview?.refresh();
      status.textContent = '';
    } catch (error) {
      status.textContent = ['42P01', 'PGRST205'].includes(error.code)
        ? 'Site text editing needs a one-time database update. Run backend/upgrade-site-copy.sql in Supabase.'
        : 'Site text could not load. Please try again.';
      retry.hidden = false;
    }
  }

  function bind(guard, connection) {
    retry.onclick = () => guard(() => load(connection()));
    form.onsubmit = event => {
      event.preventDefault();
      guard(async () => {
        const updates = changes();
        if (!updates.size) {
          status.textContent = 'There are no changes to save.';
          return;
        }
        status.textContent = 'Saving site text…';
        try {
          await copy.save(connection(), updates);
          for (const [key, value] of updates) {
            baseline.set(key, value);
            inputs.get(key).value = value || copy.fields[key].fallback;
          }
          status.textContent = 'Your changes are live on the journal.';
          window.JournalSitePreview?.refresh();
        } catch (_) {
          status.textContent = 'The changes could not be saved. Your edits are still here. Try saving again.';
        }
      });
    };
  }

  return { bind, load, reset, previewValues, dirty: () => changes().size > 0 };
})();
