/* Show the title card on the first homepage visit in a tab. */
(() => {
  if (window !== window.top || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const seenKey = 'atw-title-card-seen';
  try {
    if (sessionStorage.getItem(seenKey)) return;
    sessionStorage.setItem(seenKey, '1');
  } catch (_) {
    // The title card still works when browser storage is unavailable.
  }

  const root = document.documentElement;
  const listeners = new AbortController();
  root.classList.add('home-title-card');

  function finish() {
    root.classList.remove('home-title-card');
    listeners.abort();
  }

  for (const event of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll']) {
    window.addEventListener(event, finish, { passive: true, signal: listeners.signal });
  }
  window.addEventListener('animationend', event => {
    if (event.animationName === 'home-opening-copy-in') finish();
  }, { signal: listeners.signal });
})();
