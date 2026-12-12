window.JournalHomeFeatureEditor = (() => {
  const features = window.JournalHomeFeatures;
  const root = document.querySelector('#homepage-feature-controls');
  const controls = new Map();
  let observer;

  function reset() {
    observer?.disconnect();
    controls.clear();
    root.replaceChildren();
    root.hidden = true;
  }

  function candidatesFrom(rows) {
    const journey = window.JournalJourney;
    const used = new Set(rows.flatMap(row => row.themes || []));
    const tags = journey.themes.filter(id => used.has(id)).map(id => ({ id, name: journey.themeName(id) }));
    const photos = new Map();
    for (const row of [...rows].sort((a, b) => b.entry_date.localeCompare(a.entry_date))) {
      const converted = window.JournalBackend.entryFromRow(row, {});
      for (const id of features.photoIds(converted.entry)) {
        const photo = converted.photos[id];
        if (!photo?.path || photo.sample || photo.coverOnly || photos.has(photo.path)) continue;
        photos.set(photo.path, { id: photo.path, name: photo.alt, story: row.title });
      }
    }
    return { home_featured_tags: tags, home_featured_photos: [...photos.values()] };
  }

  function draw(saved, rows, changed) {
    reset();
    const choices = candidatesFrom(rows);
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(async entries => {
        const visible = entries.filter(entry => entry.isIntersecting).map(entry => entry.target);
        for (const target of visible) observer.unobserve(target);
        if (!visible.length) return;
        try {
          const urls = await window.JournalBackend.signedPhotos(visible.map(target => target.dataset.thumb));
          for (const target of visible) if (target.isConnected) target.src = urls[target.dataset.thumb];
        } catch (_) { /* The photo description stays available if thumbnails cannot load. */ }
      });
    }

    for (const [key, definition] of Object.entries(features.settings)) {
      const group = document.createElement('fieldset');
      group.dataset.homeSelection = key;
      const legend = document.createElement('legend');
      legend.textContent = definition.title;
      const modeLabel = document.createElement('label');
      modeLabel.textContent = 'Show on the homepage';
      const mode = document.createElement('select');
      modeLabel.append(mode);
      for (const [value, text] of [['auto', definition.automatic], ['custom', 'Choose what appears'], ['hidden', 'Hide this section']]) {
        mode.add(new Option(text, value));
      }

      const list = document.createElement('div');
      list.className = 'homepage-feature-options';
      const note = document.createElement('p');
      note.className = 'field-help';
      note.setAttribute('role', 'status');
      const decoded = features.decode(saved.get(key), definition.limit);
      const selected = new Set(decoded.selected);
      const activeIds = new Set(choices[key].map(item => item.id));
      // Keep stale selections harmless so an unrelated wording edit never alters the saved choice.
      const countShown = () => [...selected].filter(id => activeIds.has(id)).length;
      mode.value = decoded.mode;

      for (const item of choices[key]) {
        const label = document.createElement('label');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = selected.has(item.id);
        label.append(box);
        if (item.story && observer) {
          const picture = document.createElement('img');
          picture.alt = '';
          picture.dataset.thumb = item.id;
          label.append(picture);
          observer.observe(picture);
        }
        const copy = document.createElement('span');
        copy.textContent = item.name;
        if (item.story) {
          const story = document.createElement('small');
          story.textContent = item.story;
          copy.append(story);
        }
        label.append(copy);
        list.append(label);
        box.addEventListener('change', () => {
          if (!box.checked) selected.delete(item.id);
          else if (countShown() < definition.limit) {
            if (selected.size >= definition.limit) {
              for (const id of selected) if (!activeIds.has(id)) selected.delete(id);
            }
            selected.add(item.id);
          } else {
            box.checked = false;
            note.textContent = `Choose up to ${definition.limit}. Uncheck one to make room.`;
            return;
          }
          updateNote();
          changed();
        });
      }

      function updateNote() {
        list.hidden = mode.value !== 'custom' || !choices[key].length;
        note.textContent = mode.value === 'custom'
          ? choices[key].length
            ? `${countShown()} selected. The section is hidden if the selection is empty.`
            : 'Publish stories with tags or photos first. They’ll appear here when available.'
          : '';
      }

      mode.addEventListener('change', () => { updateNote(); changed(); });
      group.append(legend, modeLabel, note, list);
      root.append(group);
      controls.set(key, { mode, selected });
      updateNote();
    }
    root.hidden = false;
  }

  function values() {
    return new Map([...controls].map(([key, { mode, selected }]) => [
      key,
      mode.value === 'custom' ? JSON.stringify([...selected]) : mode.value === 'hidden' ? 'hidden' : ''
    ]));
  }

  return { draw, reset, values };
})();
