/* Site pages: tap words or a photo in the private preview to jump straight to its box.
   The preview page asks through window.parent; nothing here changes what the preview shows. */
window.JournalSitePreviewEdit = (() => {
  const layout = document.querySelector('#site-editor-layout');

  function fieldFor(target) {
    if (!layout || layout.hidden || !target?.key) return null;
    if (target.type === 'text') {
      const input = document.getElementById(`site-copy-${target.key}`);
      return input && { box: input.closest('[data-text-field]') || input, focus: input };
    }
    if (target.type === 'photo') {
      const form = layout.querySelector(`[data-photo-slot="${CSS.escape(target.key)}"]`);
      return form && { box: form, focus: form.querySelector('[name="alt"]') || form.querySelector('button, input') };
    }
    return null;
  }

  function can(target) {
    return Boolean(fieldFor(target));
  }

  function edit(target) {
    const field = fieldFor(target);
    if (!field) return false;
    const panel = field.box.closest('[role="tabpanel"]');
    const tab = panel && document.querySelector(`[aria-controls="${CSS.escape(panel.id)}"]`);
    if (tab && tab.getAttribute('aria-selected') !== 'true') tab.click();
    for (let parent = field.box.parentElement; parent; parent = parent.parentElement) {
      if (parent.tagName === 'DETAILS') parent.open = true;
    }
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    field.box.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' });
    field.focus?.focus({ preventScroll: true });
    field.box.classList.remove('preview-tapped');
    void field.box.offsetWidth;
    field.box.classList.add('preview-tapped');
    setTimeout(() => field.box.classList.remove('preview-tapped'), 1800);
    return true;
  }

  return { can, edit };
})();
