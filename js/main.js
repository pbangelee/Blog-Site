(async () => {
/* Along the Way: shared page logic. Each page sets <body data-page="..."> */
const J = window.JOURNAL, Journey=window.JournalJourney, config=window.JOURNAL_CONFIG||{};
const siteCopy = window.JournalSiteCopy;
const skipLink = document.querySelector('.skip');
const updateSkipLink = () => { if (skipLink) skipLink.href = new URL('#main', location.href).href; };
updateSkipLink();
const sitePreview = (() => {
  if (window.parent === window || new URLSearchParams(location.search).get('preview') !== 'site-content') return;
  try {
    const bridge = window.parent.JournalSitePreview;
    if (bridge?.matches(window)) return bridge;
  } catch (_) { /* The private preview is only available in the same-origin Writing Room. */ }
})();
const publicPhotos = window.JournalBackend?.configured ? window.JournalSitePhotos?.forReaders(
  () => window.JournalBackend.connect(),
  Boolean(sitePreview)
) : undefined;
let siteCopyValues;
let focusFamilyPhoto;
let highlightedText;
let previewOutline;
let previewExample;
let pendingOutlineFrame;

function updatePreviewOutline() {
  if (pendingOutlineFrame) return;
  pendingOutlineFrame = requestAnimationFrame(() => {
    pendingOutlineFrame = undefined;
    if (!highlightedText?.isConnected) {
      if (previewOutline) previewOutline.hidden = true;
      return;
    }
    const range = document.createRange();
    range.selectNodeContents(highlightedText);
    const text = range.getBoundingClientRect();
    const bounds = text.width && text.height ? text : highlightedText.getBoundingClientRect();
    const left = Math.max(4, bounds.left - 7);
    const top = Math.max(4, bounds.top - 5);
    const right = Math.min(innerWidth - 4, bounds.right + 7);
    const bottom = Math.min(innerHeight - 4, bounds.bottom + 5);
    previewOutline.hidden = right <= left || bottom <= top;
    if (previewOutline.hidden) return;
    Object.assign(previewOutline.style, {
      left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px`
    });
  });
}

function previewTextTarget(key, copy) {
  const actual = key && [...document.querySelectorAll(`[data-site-copy="${CSS.escape(key)}"]`)]
    .find(target => target.getClientRects().length && getComputedStyle(target).visibility === 'visible');
  if (actual || !key || document.body.dataset.page !== 'home') {
    previewExample?.remove();
    previewExample = undefined;
    return actual || null;
  }

  // A field can still be edited when its public section has no stories, tags, or images yet.
  const field = siteCopy.fields[key];
  const anchor = {
    Journal: '#stories', Tags: '#home-featured-tags', 'Photo strip': '#home-featured-photos',
    Family: '#home-family-album', Journey: '#home-journey-title'
  }[field?.section];
  const section = anchor && document.querySelector(anchor);
  if (!section) return null;
  if (!previewExample?.isConnected || previewExample.dataset.previewKey !== key) {
    previewExample?.remove();
    previewExample = document.createElement('aside');
    previewExample.className = 'site-preview-example container';
    previewExample.dataset.previewKey = key;
    const note = document.createElement('small');
    note.textContent = 'Preview only · This text appears when the section has content.';
    previewExample.append(note, document.createElement('p'));
    section.after(previewExample);
  }
  const sample = previewExample.querySelector('p');
  sample.textContent = copy.get(key) || field.fallback;
  return sample;
}

function scrollPreviewTo(target) {
  const strip = target.closest('.life-track');
  if (strip) {
    const frame = strip.getBoundingClientRect();
    const item = target.getBoundingClientRect();
    if (item.left < frame.left || item.right > frame.right) {
      strip.scrollLeft += item.left - frame.left - 12;
    }
  }
  const bounds = target.getBoundingClientRect();
  const inset = Math.max(83, (window.innerHeight - bounds.height) / 2);
  window.scrollTo({ top: Math.max(0, window.scrollY + bounds.top - inset), behavior: 'instant' });
}
let albumGroups = publicPhotos ? [] : window.JournalFamilyPhotos?.groups(new Map()) || [];
let albumUnavailable = false;
const applySiteCopy = sitePreview ? siteCopy.forPreview() : siteCopy?.apply;

function updateSitePreview() {
  if (!sitePreview) {
    renderHomeFeatures();
    if (siteCopyValues) applySiteCopy(siteCopyValues);
    return;
  }
  const draft = sitePreview.draft(window);
  if (!draft) return;
  const copy = new Map([...(siteCopyValues || []), ...draft.text]);
  renderHomeFeatures();
  applySiteCopy(copy);
  publicPhotos?.setPreview(draft.photos);
  const nextHighlight = previewTextTarget(draft.activeText, copy);
  if (nextHighlight && !previewOutline) {
    previewOutline = document.createElement('div');
    previewOutline.className = 'site-preview-outline';
    previewOutline.setAttribute('aria-hidden', 'true');
    document.body.append(previewOutline);
  }
  const previousHighlight = highlightedText;
  highlightedText = nextHighlight;
  updatePreviewOutline();
  const focus = draft.focus;
  if (!focus) {
    if (nextHighlight && previousHighlight && !previousHighlight.isConnected) scrollPreviewTo(nextHighlight);
    return;
  }
  if (focus.type === 'photo' && /^(family|album)-/.test(focus.key)) {
    if (focusFamilyPhoto?.(focus.key)) sitePreview.focused(window, focus);
    return;
  }
  focusFamilyPhoto?.();
  const attribute = focus.type === 'photo' ? 'site-photo' : 'site-copy';
  const target = focus.type === 'text'
    ? nextHighlight
    : document.querySelector(`[data-${attribute}="${CSS.escape(focus.key)}"]`);
  if (!target) return;
  scrollPreviewTo(target);
  sitePreview.focused(window, focus);
}

if (sitePreview) {
  window.addEventListener('site-preview-change', updateSitePreview);
  window.addEventListener('resize', updatePreviewOutline);
  window.addEventListener('scroll', updatePreviewOutline, { capture: true, passive: true });
  document.fonts?.ready.then(updatePreviewOutline);
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link) return;
    const target = new URL(link.href);
    if (!target.hash || target.origin !== location.origin || target.pathname !== location.pathname || target.search !== location.search) {
      event.preventDefault();
    }
  });
  initTapToEdit();
}

// In the Writing Room preview, words and photos can be tapped to jump to their box.
function initTapToEdit() {
  const editor = () => { try { return window.parent.JournalSitePreviewEdit; } catch (_) { return undefined; } };
  const style = document.createElement('style');
  style.textContent = `.site-preview-hover{outline:2px dashed #a64f37!important;outline-offset:4px;border-radius:4px;cursor:pointer}
#site-preview-tap{position:fixed;z-index:2147483000;padding:5px 11px;border-radius:999px;background:#a64f37;color:#fff;font:500 12px/1.2 Inter,system-ui,sans-serif;pointer-events:none;box-shadow:0 4px 12px rgba(60,40,30,.25);white-space:nowrap}
#site-preview-tap[hidden]{display:none}`;
  document.head.append(style);
  const badge = document.createElement('span');
  badge.id = 'site-preview-tap';
  badge.hidden = true;
  badge.setAttribute('aria-hidden', 'true');
  badge.textContent = '✎ Tap to edit';
  document.body.append(badge);
  let hovered;

  function targetOf(node) {
    const el = node?.closest?.('[data-site-copy], img[data-site-photo]');
    if (!el) return null;
    const target = el.matches('img')
      ? { type: 'photo', key: el.dataset.sitePhoto }
      : { type: 'text', key: el.dataset.siteCopy };
    return editor()?.can(target) ? { ...target, el } : null;
  }
  function clear() {
    hovered?.classList.remove('site-preview-hover');
    hovered = null;
    badge.hidden = true;
  }
  function place(el) {
    const box = el.getBoundingClientRect();
    badge.hidden = false;
    const top = box.top > 34 ? box.top - 30 : box.top + 6;
    badge.style.top = `${Math.max(4, top)}px`;
    badge.style.left = `${Math.max(4, Math.min(innerWidth - badge.offsetWidth - 4, box.right - badge.offsetWidth))}px`;
  }

  document.addEventListener('mouseover', event => {
    const target = targetOf(event.target);
    if (target?.el === hovered) return;
    clear();
    if (!target) return;
    hovered = target.el;
    hovered.classList.add('site-preview-hover');
    place(hovered);
  });
  document.addEventListener('mouseleave', clear);
  window.addEventListener('scroll', () => { if (hovered) place(hovered); }, { passive: true });
  document.addEventListener('click', event => {
    const target = targetOf(event.target);
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    clear();
    editor()?.edit({ type: target.type, key: target.key });
  }, true);
}
let visiblePeriods=Journey.visiblePeriods();
let fetching=false;
const $ = (s, el = document) => el.querySelector(s);
let params = new URLSearchParams(location.search);
const browsePage=['entries','gallery','chapter','chapters','story'].includes(document.body.dataset.page);
const browseKey='along-the-way-browse-'+document.body.dataset.page;
if (document.body.dataset.page === 'gallery' && !location.search) {
  try {
    const saved = sessionStorage.getItem(browseKey);
    if (saved) {
      params = new URLSearchParams(saved);
      const url = new URL(location.href);
      url.search = params.toString();
      rememberQuery(url);
    }
  } catch (_) {}
}

function rememberQuery(url) {
  history.replaceState(null, '', url);
  updateSkipLink();
  try { sessionStorage.setItem(browseKey, url.searchParams.toString()); } catch (_) {}
}


/* ---------- data helpers ---------- */
let chapters = [...J.chapters].sort((a, b) => a.order - b.order);
const chapterById = id => chapters.find(c => c.id === id);
const byDate = (a, b) => a.date.localeCompare(b.date);
// Reading order follows the actual story dates across collections.
let orderedEntries = [...J.entries].sort(byDate);
let newestFirst = [...J.entries].sort((a, b) => byDate(b, a));
const entryUrl = e => e ? `entry/?id=${encodeURIComponent(e.id)}` : "chapters/";
const chapterUrl = c => c ? `chapter/?id=${encodeURIComponent(c.id)}` : "chapters/";
const fmtDate = d => new Date(d + "T12:00:00").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
const photoIdsOf = e => [e.cover, ...e.body.flatMap(b => b.type === "photo" ? [b.id] : b.type === "group" ? b.ids : [])];
const allPhotos = () => {
  const seen = new Set(), list = [];
  orderedEntries.forEach(e => photoIdsOf(e).forEach(id => {
    if (seen.has(id)) return; seen.add(id);
    if(J.photos[id]&&!J.photos[id].sample&&!J.photos[id].coverOnly)list.push({ ...J.photos[id], id, entry: e, chapter: chapterById(e.chapter) });
  }));
  return list;
};
const themeDrawing = id => {
 const paths=['M17 21Q49 7 83 22L81 68Q50 79 18 66Z','M24 15Q56 10 79 29Q91 58 66 73Q34 83 16 57Q7 33 24 15Z','M18 23Q50 12 82 20L87 61Q52 76 15 65Z'];
 const hash=[...String(id)].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,0);
 return `<svg class="theme-drawing" viewBox="0 0 100 90" aria-hidden="true"><path class="theme-wash" d="${paths[hash%3]}"/><path class="theme-outline" d="${paths[hash%3]}"/><path class="theme-scribble" d="M34 44Q48 39 65 44M37 53Q51 49 61 52"/></svg>`;
};
const notFound = (what) => `<div class="container narrow notice"><h1>We couldn't find that ${what}</h1>
  <p>It may have moved or never existed. Let's get you back on the path.</p>
  <p><a class="btn" href="chapters/">Browse the chapters</a> <a class="btn btn-quiet" href="./">Go home</a></p></div>`;

/* ---------- shared header & footer ---------- */

function buildChrome() {
  const page = document.body.dataset.page;
  const shared=window.JournalReader.chrome(page);
  $("#site-header").innerHTML = shared.header;
  $("#site-footer").innerHTML = shared.footer;
  const btn = $(".menu-toggle"), nav = $("#site-nav");
  btn.addEventListener("click", () => {
    const open = btn.getAttribute("aria-expanded") === "true";
    btn.setAttribute("aria-expanded", String(!open)); nav.classList.toggle("open", !open);
    btn.textContent = open ? "Menu" : "Close";

  });
  const mobileNav = matchMedia("(max-width: 760px)");
  const syncMenu = () => { nav.inert = mobileNav.matches && btn.getAttribute("aria-expanded") !== "true"; };
  syncMenu(); mobileNav.addEventListener?.("change", () => { if (!mobileNav.matches) { nav.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); btn.textContent="Menu"; } syncMenu(); });
  btn.addEventListener("click", syncMenu);
  document.addEventListener("click", e => { if (mobileNav.matches && nav.classList.contains("open") && !e.target.closest("#site-header")) { btn.click(); } });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && nav.classList.contains("open")) { btn.click(); btn.focus(); } });
}

/* ---------- reusable fragments ---------- */
const IMAGE_SIZES = {"images/hero-ocean.jpg": [1800, 1100], "images/chapter-mtc.jpg": [1200, 800], "images/mtc-class.jpg": [800, 1100], "images/chapter-mission.jpg": [1200, 800], "images/market.jpg": [1200, 800], "images/mtc-garden.jpg": [1200, 800], "images/author-placeholder.jpg": [700, 700], "images/mtc-gate.jpg": [1200, 800], "images/market-hills.jpg": [800, 1100], "images/envelope.jpg": [1200, 800], "images/mtc-walk.jpg": [1200, 800], "images/bus-ride.jpg": [1200, 800], "images/arrival.jpg": [1200, 800], "images/packing.jpg": [1200, 800], "images/chapter-before.jpg": [1200, 800]};
const attr = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;", "'":"&#39;"}[c]));
const img = (p, cls = "", eager = false) => {
  const dims = IMAGE_SIZES[p.src];
  const responsive = dims ? ` width="${dims[0]}" height="${dims[1]}" srcset="${p.src.replace(/\.jpg$/, '-480.webp')} 480w${dims[0] >= 960 ? `, ${p.src.replace(/\.jpg$/, '-960.webp')} 960w` : ''}" sizes="(max-width: 760px) 100vw, 600px"` : '';
  return `<img class="${cls}" src="${attr(p.src)}" alt="${attr(p.alt)}"${responsive} loading="${eager ? 'eager' : 'lazy'}" decoding="async"${eager ? ' fetchpriority="high"' : ''}>`;
};
const entryCard = e => `
  <article class="entry-card">
    <a class="entry-card-photo" href="${entryUrl(e)}" tabindex="-1" aria-hidden="true">${J.photos[e.cover]?.sample?`<span class="text-cover" aria-hidden="true">${attr(Journey.forEntry(e)?.title||"Along the Way")}</span>`:img(J.photos[e.cover])}</a>
    <div class="entry-card-text">
      <p class="meta"><time datetime="${e.date}">${fmtDate(e.date)}</time> <span aria-hidden="true">&middot;</span> <a href="entries/?year=${encodeURIComponent(Journey.forEntry(e)?.id||'')}">${attr(Journey.forEntry(e)?.title||'The Journey')}</a></p>
      <h3><a href="${entryUrl(e)}">${e.title}</a></h3>
      <p>${e.excerpt}</p>
      <a class="read-more" href="${entryUrl(e)}">Read more<span class="sr-only"> about ${e.title}</span></a>
    </div>
  </article>`;
const periodCard = p => {
 const list=newestFirst.filter(e=>Journey.inPeriod(e,p.id));
 const photo=list.map(e=>J.photos[e.cover]).find(ph=>ph&&!ph.sample);
 return `<a class="year-card" href="entries/?year=${encodeURIComponent(p.id)}&sort=oldest">${photo?img(photo):`<div class="year-mark" aria-hidden="true">${p.id==='before'?'The beginning':(/year-\d+$/.test(p.id)?p.id.slice(-1).padStart(2,'0'):'Along the Way')}</div>`}<div class="year-card-copy"><h3>${attr(p.title)}</h3><p>${attr(p.description)}</p><span class="journey-count-badge">${fetching?'Explore stories':list.length?`${list.length} ${list.length===1?'entry':'entries'}`:'Stories to come'} <span aria-hidden="true">↗</span></span></div></a>`;
};
const figure = (p, cls = "") => !p||p.sample ? "" : `<figure class="${cls}">${img(p, "", cls === "cover")}${p.caption ? `<figcaption>${p.caption}</figcaption>` : ""}</figure>`;


function homeFamilyMarkup() {
  // The family album groups hang on a little clothesline; each print opens its group on About Us.
  const lineCovers = { us: 'family-01', 'original-kids': 'family-09', grandkids: 'family-13' };
  const lineItems = albumGroups
    .filter(group => group.photos.length)
    .map(group => ({ id: group.id, label: group.title, n: group.photos.length, photo: group.photos.find(photo => photo.id === lineCovers[group.id]) || group.photos[0] }))
    .slice(0, 4);
  const lineTilt = [-5, 2.5, 6, -3];
  const familyImage = (p, sizes) => `<img data-site-photo="${attr(p.id)}"${p.thumb?` src="${attr(p.thumb)}" srcset="${attr(p.thumb)} ${p.smallWidth}w, ${attr(p.src)} ${p.largeWidth}w" sizes="${sizes}"`:''} width="${p.width}" height="${p.height}" alt="${attr(p.alt)}" loading="lazy" decoding="async">`;
  return lineItems.length?`<section class="container home-family-preview" aria-labelledby="home-family-title"><div class="home-family-copy"><p class="eyebrow" data-site-copy="home_family_eyebrow">The people along the way</p><h2 id="home-family-title" data-site-copy="home_family_heading">A little more <br>about <em>us.</em></h2><p data-site-copy="home_family_intro">Meet our family, one photograph at a time.</p><a class="family-album-link" href="about/#our-family" data-site-copy="home_family_link">Open our family album</a></div><div class="home-family-stack clothesline-wrap"><div class="clothesline" style="--count:${lineItems.length}"><svg class="clothesline-string" viewBox="0 0 600 60" preserveAspectRatio="none" aria-hidden="true"><path d="M-4 6 Q300 64 604 6"/></svg><ul class="clothesline-photos" aria-label="Family photographs">${lineItems.map((it,i)=>{const t=(i+.5)/lineItems.length,drop=Math.round(6+116*t*(1-t));return `<li style="--i:${i};--r:${lineTilt[i%lineTilt.length]}deg;--drop:${drop}px"><a class="line-photo" href="about/?group=${attr(it.id)}#our-family" aria-label="${attr(it.label)}, ${it.n} ${it.n===1?'photograph':'photographs'}. Open in the family album."><span class="line-pin" aria-hidden="true"></span><span class="line-photo-img">${familyImage(it.photo,'(max-width:760px) 30vw, 200px')}</span><span class="line-caption"><span class="line-name">${attr(it.label)}</span><span class="line-count">${it.n} ${it.n===1?'photo':'photos'}</span></span></a></li>`;}).join('')}</ul></div><p class="clothesline-hint" aria-hidden="true" data-site-copy="home_family_hint">tap a photo to open it</p></div></section>`:'';
}

function renderHomeFeatures() {
  const tags = document.getElementById('home-featured-tags');
  const shelf = document.getElementById('home-featured-photos');
  if (!tags || !shelf || tags.dataset.rendered) return;

  const usedThemes = Journey.themes.filter(id => newestFirst.some(entry => (entry.themes || []).includes(id)));
  // Themes stand in a row like ribbon bookmarks; each opens the stories with that theme.
  const markShift = [0, 14, -6, 8, -2, 12];
  tags.innerHTML = usedThemes.length?`<section class="theme-shelf" aria-labelledby="home-themes-title"><div class="container"><h2 id="home-themes-title" data-site-copy="home_tags_heading">What we’re learning along the way</h2><p class="theme-shelf-sub" data-site-copy="home_tags_intro">Explore by themes.</p><ul class="bookmarks">${usedThemes.map((t,i)=>{const count=newestFirst.filter(e=>(e.themes||[]).includes(t)).length;return `<li><a class="bookmark" href="entries/?theme=${encodeURIComponent(t)}" style="--theme-color:${Journey.themeColor(t)};--shift:${markShift[i%markShift.length]}px"><span class="bookmark-name">${attr(Journey.themeName(t))}</span><span class="bookmark-count" aria-hidden="true">${count}</span><span class="sr-only">${count} ${count===1?'story':'stories'}</span></a></li>`;}).join('')}</ul></div></section>`:'';
  tags.dataset.rendered = 'true';

  const real = allPhotos().slice(-12).reverse();
  shelf.innerHTML = real.length?`<section class="container journal-photo-shelf" aria-labelledby="home-photos-title"><div class="section-heading"><div><p class="eyebrow" data-site-copy="home_photos_eyebrow">Little glimpses</p><h2 id="home-photos-title" data-site-copy="home_photos_heading">Life between the lines.</h2></div><a class="journal-text-link" href="gallery/" data-site-copy="home_photos_link">All photographs</a></div><div class="life-strip" data-strip><div class="life-track" data-track tabindex="0" role="region" aria-label="Photographs from the journal. Scroll sideways to see more.">${real.map((p,i)=>{const t=p.entry?.titleText||p.entry?.title||'From the journal';return `<a class="life-card" style="--r:${[-1.6,1.2,-.8,1.8,-1.2,.9][i%6]}deg" href="${p.entry?.id?`entry/?id=${encodeURIComponent(p.entry.id)}`:`gallery/?photo=${encodeURIComponent(p.id)}`}" aria-label="Read journal entry: ${attr(t)}"><span class="life-photo">${img(p)}</span><span class="life-caption"><span class="life-title"><span data-site-copy="home_photos_story_link">Read the story</span> <span aria-hidden="true">↗</span></span></span></a>`;}).join('')}</div><div class="life-controls" data-controls><span class="life-hint" data-site-copy="home_photos_hint">Drag or swipe</span><div class="life-progress" aria-hidden="true"><span data-progress></span></div><div class="life-arrows"><button type="button" class="life-arrow" data-dir="-1" aria-label="Previous photographs"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg></button><button type="button" class="life-arrow" data-dir="1" aria-label="Next photographs"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.5 6 6 6-6 6"/></svg></button></div></div></div></section>`:'';
}

// A page that is waiting for its first stories or photos.
const WAITING_DRAWINGS = {
  path: '<svg class="waiting-drawing" viewBox="0 0 300 170" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="222" cy="52" r="19" fill="#f6dfb0" stroke="none"/><path d="M8 100Q70 66 142 92T292 78V168H8Z" fill="#dfe7d9" stroke="none"/><path d="M8 124Q92 96 170 118T292 112V168H8Z" fill="#c9d8bd" stroke="none"/><path d="M128 168C120 146 178 144 170 128C164 116 188 112 196 106L202 107C198 116 186 119 190 130C196 146 168 150 176 168Z" fill="#fbf1e2" stroke="none"/><path d="M78 146V74"/><path d="M58 80h40l10 9-10 9H58Z" fill="#fffaf2"/><path d="M66 89h24" stroke-width="1.5"/><path d="M34 44q6-6 11 0q5-6 11 0M66 30q5-5 9 0q4-5 9 0" stroke-width="1.5"/><path d="M238 146v-12M250 150v-14M56 154v-10" stroke="#7d8f72" stroke-width="1.5"/><g stroke="none"><circle cx="238" cy="132" r="3.5" fill="#e6a48e"/><circle cx="250" cy="134" r="3.5" fill="#fffaf2"/><circle cx="56" cy="142" r="3.5" fill="#efc36f"/></g></svg>',
  photos: '<svg class="waiting-drawing" viewBox="0 0 300 150" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 22Q150 62 294 22"/><g class="waiting-sway"><path d="M44 40h58v72H44Z" fill="#fffdf7"/><path d="M50 46h46v46H50Z" fill="#dce8eb" stroke="none"/><path d="M50 84q14-12 24-3t22-5v16H50Z" fill="#c9d8bd" stroke="none"/><path d="M73 28v16" stroke="#a64f37" stroke-width="5"/></g><g class="waiting-sway"><path d="M121 50h58v72h-58Z" fill="#fffdf7"/><path d="M127 56h46v46h-46Z" fill="#f3e2d3" stroke="none"/><path d="M150 90c-20-12-12-25 0-15c12-10 20 3 0 15Z" fill="#e6a48e" stroke="none"/><path d="M150 38v16" stroke="#a64f37" stroke-width="5"/></g><g class="waiting-sway"><path d="M198 40h58v72h-58Z" fill="#fffdf7"/><path d="M204 46h46v46h-46Z" fill="#f6ecd2" stroke="none"/><circle cx="227" cy="69" r="10" fill="#efc36f" stroke="none"/><path d="M227 28v16" stroke="#a64f37" stroke-width="5"/></g></svg>'
};
const waiting = (drawing, title, text, action = '') => `<div class="waiting">${WAITING_DRAWINGS[drawing]}<h2>${title}</h2><p>${text}</p>${action}</div>`;
// Point readers to a story they can open now, unless they are already looking at every one.
const readMeanwhile = () => newestFirst.length ? `<div class="waiting-next"><p class="eyebrow">Read in the meantime</p><div class="entry-list compact-entries">${entryCard(newestFirst[0])}</div></div>` : '';

// Swap the outline for the story, keeping the preview photo in place until the real one is ready.
function settleStory(outline) {
  if (!outline) return;
  const story = $('#main .editorial-entry'), cover = $('.story-cover', story);
  story.classList.add('story-arrived');
  story.classList.toggle('was-known', outline.classList.contains('is-known'));
  if (!cover) return;
  const photo = $('img', cover), button = $('.story-photo-open', cover);
  button.style.backgroundImage = $('.story-loading-photo', outline)?.style.backgroundImage || '';
  if (photo.complete && photo.naturalWidth) return;
  cover.classList.add('is-waiting');
  photo.decode().catch(() => {}).finally(() => cover.classList.remove('is-waiting'));
}
// Everything a reader sees on a story page except photo links, which change on every visit.
function storyContents(id) {
  const ordered = [...J.entries].sort(byDate), i = ordered.findIndex(e => e.id === id);
  if (i < 0) return '';
  const around = [ordered[i - 1], ordered[i + 1]].map(e => e && [e.id, e.title, J.photos[e.cover]?.path]);
  const photos = photoIdsOf(ordered[i]).map(p => ({ ...J.photos[p], src: '' }));
  return JSON.stringify([ordered[i], photos, around, Journey.forEntry(ordered[i])?.title, (ordered[i].themes || []).map(t => [Journey.themeName(t), Journey.themeColor(t)])]);
}

/* ---------- page renderers ---------- */
const pages = {
  home() {
    const heroBase=config.heroPhoto||'images/hero/home';
    const opening=`<section class="home-opening"${config.welcomePhoto?' data-photo':''} aria-labelledby="home-title">
      ${config.welcomePhoto?`<img class="home-opening-photo" data-site-photo="home" src="${attr(heroBase)}-1600.webp" srcset="${attr(heroBase)}-900.webp 900w, ${attr(heroBase)}-1600.webp 1600w, ${attr(heroBase)}-2560.webp 2560w" sizes="100vw" width="2560" height="1707" alt="${attr(config.welcomePhotoAlt||'')}" fetchpriority="high" decoding="async">`:''}
      <h1 id="home-title" data-site-copy="home_title"><picture><source media="(max-width: 760px)" srcset="images/brand/logo-stacked.svg"><img src="images/brand/logo-horizontal.svg" alt="Along the Way" width="1806" height="476"></picture></h1>
      <div class="home-opening-copy">
        <p class="home-opening-intro" data-site-copy="home_intro">${attr(config.welcomeIntro || 'A journey of faith, family, and service.')}</p>
        <a class="home-opening-link" href="#stories"><span data-site-copy="home_opening_link">Explore the journal</span><span class="home-opening-arrow" aria-hidden="true">↓</span></a>
      </div>
    </section>`;

    const today=new Date();
    const current=Journey.periodFor(`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`);
    const journey=visiblePeriods.length?`<section class="journal-journey-band" aria-labelledby="home-journey-title"><div class="container"><div class="section-heading"><div><p class="eyebrow">One journey, many moments</p><h2 id="home-journey-title" data-site-copy="home_journey_heading">The journey so far<span class="hand">…and still becoming.</span></h2></div><a class="journal-text-link" href="chapters/" data-site-copy="home_journey_link">Browse by year</a></div><ol class="journal-journey-list">${visiblePeriods.map((p,i)=>{const list=newestFirst.filter(e=>Journey.inPeriod(e,p.id));const photo=list.map(e=>J.photos[e.cover]).find(ph=>ph&&!ph.sample);return `<li><a href="entries/?year=${encodeURIComponent(p.id)}&sort=oldest"${current?.id===p.id?' class="is-current"':''}><span class="journey-step" aria-hidden="true">${String(i+1).padStart(2,'0')}</span><span class="journey-step-copy">${photo?img(photo,'journey-stop-photo'):''}<span class="journey-step-title">${attr(p.title)}</span><span class="journey-step-description">${attr(p.description||'Explore this part of the journey.')}</span>${list.length?`<span class="journey-entry-count"><b>${list.length}</b> ${list.length===1?'entry':'entries'}</span>`:!fetching&&current?.id!==p.id?'<span class="journey-entry-count">Stories to come</span>':''}${current?.id===p.id?'<span class="journey-now">We’re here</span>':''}</span><span class="journey-step-arrow" aria-hidden="true">↗</span></a></li>`;}).join('')}</ol></div></section>`:'';
    const content=`<section class="container home-latest" id="stories" aria-labelledby="home-stories-title"><div class="section-heading"><div><p class="eyebrow">The journal</p><h2 id="home-stories-title" data-site-copy="${newestFirst.length?'home_journal_heading':'home_journal_empty_heading'}">${newestFirst.length?'Latest entries':'The journal'}</h2></div>${newestFirst.length?'<a class="journal-text-link" href="entries/" data-site-copy="home_journal_link">All entries</a>':''}</div><div class="journal-story-grid" id="home-entry-list"></div></section>
    <div id="home-featured-tags"></div>${journey}<div id="home-family-album">${homeFamilyMarkup()}</div>
    <div id="home-featured-photos"></div>
    `;
    // Keep the opening node in place when published stories arrive. The title,
    // photos, and keyboard focus must not restart after a fetch.
    const existing=document.getElementById('journal-content');
    if(existing){existing.innerHTML=content;}else{
      $('#main').innerHTML=opening+'<div id="journal-content">'+content+'</div>';

    }

    function storyCard(e,index){
      const photo=J.photos[e.cover],hasPhoto=photo&&!photo.sample;
      return `<article class="journal-story ${index===0?'journal-story-featured':'journal-story-small'} ${hasPhoto?'':'journal-story-text'}"><a class="journal-story-image" href="${entryUrl(e)}" tabindex="-1" aria-hidden="true">${hasPhoto?img(photo):`<span class="journal-paper-cover"><span>Along the Way</span><span>${attr(Journey.forEntry(e)?.title||'From the journal')}</span></span>`}${index===0?'<span class="journal-latest-label">Latest entry</span>':''}</a><div class="journal-story-copy"><p class="meta"><time datetime="${attr(e.date)}">${fmtDate(e.date)}</time>${Journey.forEntry(e)?` <span aria-hidden="true">·</span> ${attr(Journey.forEntry(e).title)}`:''}</p><h3><a href="${entryUrl(e)}">${e.title}</a></h3><p class="journal-story-excerpt">${e.excerpt||''}</p><a class="journal-text-link" href="${entryUrl(e)}">Continue reading <span aria-hidden="true">→</span><span class="sr-only">: ${e.title}</span></a></div></article>`;
    }
    $('#home-entry-list').innerHTML=newestFirst.slice(0,3).map(storyCard).join('')||`<p class="home-journal-status" role="status"${fetching?'':' data-site-copy="home_journal_empty"'}>${fetching?'Loading entries…':'Our first entries will appear here when we share them.'}</p>`;
    if(newestFirst.length>1){
      const card=document.createElement('aside');card.className='surprise-card';
      card.innerHTML=`<div class="surprise-copy"><p class="surprise-kicker" data-site-copy="home_random_heading">Not sure where to start?</p><p class="surprise-text" data-site-copy="home_random_intro">Let the journal choose for you. One story, picked at random.</p></div><a class="surprise-btn" href="entries/"><span class="surprise-dice" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><circle cx="8.6" cy="8.6" r="1.05" fill="currentColor" stroke="none"/><circle cx="15.4" cy="8.6" r="1.05" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.05" fill="currentColor" stroke="none"/><circle cx="8.6" cy="15.4" r="1.05" fill="currentColor" stroke="none"/><circle cx="15.4" cy="15.4" r="1.05" fill="currentColor" stroke="none"/></svg></span><span class="surprise-label" data-site-copy="home_random_link">Read a random entry</span></a>`;
      const btn=card.querySelector('.surprise-btn');
      const pick=()=>{btn.href=entryUrl(newestFirst[Math.floor(Math.random()*newestFirst.length)]);};
      pick();['focus','mouseenter','touchstart'].forEach(ev=>btn.addEventListener(ev,pick,{passive:true}));
      btn.addEventListener('click',e=>{
        pick();
        if(matchMedia('(prefers-reduced-motion: reduce)').matches||btn.classList.contains('is-rolling'))return;
        e.preventDefault();const url=btn.href;btn.classList.add('is-rolling');setTimeout(()=>{location.href=url;},600);
      });
      $('#home-entry-list').after(card);
    }

  },

  story() { pages.about(); },

  entries() {
    const usedThemes=Journey.themes.filter(id=>newestFirst.some(e=>(e.themes||[]).includes(id)));
    const period=visiblePeriods.find(p=>p.id===params.get('year'));
    $('#main').innerHTML=`<div class="container narrow page-head"><p class="eyebrow"><a href="chapters/">The journey</a></p><h1 id="archive-heading">${attr(period?.title||'All entries')}</h1><p id="archive-intro">${attr(period?.description||'Stories, moments, and the lessons that connect them.')}</p></div><section class="container"><form class="archive-tools" role="search" onsubmit="return false"><label>Search<input id="archive-search" type="search" placeholder="Find a story…"></label><label>Journey section<select id="archive-year"><option value="">All sections</option>${visiblePeriods.map(p=>`<option value="${attr(p.id)}">${attr(p.title)}</option>`).join('')}</select></label><label>Theme<select id="archive-theme"><option value="">All themes</option>${usedThemes.map(t=>`<option value="${attr(t)}">${attr(Journey.themeName(t))}</option>`).join('')}</select></label><label>Order<select id="archive-sort"><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label></form><p id="archive-count" role="status"></p><div class="entry-list compact-entries" id="archive-list"></div><nav id="archive-pages" class="pagination" aria-label="Entry pages"></nav></section>`;
    const search=$('#archive-search'),sort=$('#archive-sort'),year=$('#archive-year'),theme=$('#archive-theme');
    search.value=params.get('q')||'';sort.value=params.get('sort')==='oldest'?'oldest':'newest';year.value=period?.id||'';theme.value=usedThemes.includes(params.get('theme'))?params.get('theme'):'';
    // Search and filters only earn their space once there are a few stories to look through.
    const fewStories=newestFirst.length<5&&!search.value&&!theme.value;$('.archive-tools').hidden=fewStories;
    let archivePage=Math.max(1,parseInt(params.get('page'),10)||1);
    function draw(){const selected=visiblePeriods.find(p=>p.id===year.value);$('#archive-heading').textContent=selected?.title||'All entries';$('#archive-intro').textContent=selected?.description||'Stories, moments, and the lessons that connect them.';const q=search.value.trim().toLowerCase(),list=newestFirst.filter(e=>Journey.inPeriod(e,year.value)&&(!theme.value||(e.themes||[]).includes(theme.value))&&`${e.titleText||e.title} ${e.excerpt}`.toLowerCase().includes(q));if(sort.value==='oldest')list.reverse();const pageCount=Math.max(1,Math.ceil(list.length/5));archivePage=Math.min(archivePage,pageCount);$('#archive-pages').hidden=pageCount<2;$('#archive-pages').innerHTML=`<button type="button" data-page="${archivePage-1}" ${archivePage===1?'disabled':''}>← Previous</button><span>Page ${archivePage} of ${pageCount}</span><button type="button" data-page="${archivePage+1}" ${archivePage===pageCount?'disabled':''}>Next →</button>`;$('#archive-list').innerHTML=list.slice((archivePage-1)*5,archivePage*5).map(entryCard).join('')||(q||theme.value?waiting('path','Nothing by that name yet','Try a different word, or look through everything.','<a class="btn btn-quiet" href="entries/?all=1">See all stories</a>'):year.value?waiting('path','Still being written',`Stories from ${attr(selected?.title||'this part of the journey')} will be here soon.`)+readMeanwhile():waiting('path','The first page is coming','Our first entries will appear here when we share them.'));$('#archive-count').hidden=!list.length;$('#archive-count').textContent=`${list.length} ${list.length===1?'entry':'entries'}`;const url=new URL(location.href);url.searchParams.delete('chapter');[['page',archivePage>1?String(archivePage):''],['q',search.value],['year',year.value],['theme',theme.value],['sort',sort.value==='oldest'?'oldest':'']].forEach(([key,value])=>value?url.searchParams.set(key,value):url.searchParams.delete(key));rememberQuery(url);reveal();}
    const reset=()=>{archivePage=1;draw();};search.addEventListener('input',reset);[sort,year,theme].forEach(el=>el.addEventListener('change',reset));$('#archive-pages').onclick=e=>{const b=e.target.closest('[data-page]');if(!b)return;archivePage=Number(b.dataset.page);draw();$('#archive-list').scrollIntoView({block:'start'});$('#archive-pages button:not(:disabled)')?.focus({preventScroll:true});};draw();
  },

  chapters() {
    $('#main').innerHTML=`<header class="container narrow page-head"><p class="eyebrow">Our three years of service</p><h1 data-site-copy="journey_title">The Journey</h1><p data-site-copy="journey_intro">Begin with the calling, revisit a year, or explore the latest stories.</p></header><section class="container"><div class="year-grid">${visiblePeriods.map(periodCard).join('')}</div><p class="center"><a class="btn btn-quiet" href="entries/">Browse all entries ↗</a></p></section>`;
  },

  chapter() {
    const c = chapterById(params.get("id"));
    if (!c) { $("#main").innerHTML = notFound("chapter"); return; }
    document.title = `${c.titleText ?? c.title} | ${J.site.title}`;
    const list = J.entries.filter(e => e.chapter === c.id).sort(byDate);
    $("#main").innerHTML = `<div class="container narrow page-head"><p class="meta"><a href="chapters/">All chapters</a></p>
      <h1>${c.title}</h1><p>${c.intro}</p></div>
      <div class="container"><div class="entry-list compact-entries" id="section-list"></div><nav id="section-pages" class="pagination" aria-label="Section entry pages"></nav></div>`;
    let currentPage=1;const drawSection=()=>{const total=Math.max(1,Math.ceil(list.length/5));$("#section-list").innerHTML=list.slice((currentPage-1)*5,currentPage*5).map(entryCard).join("")||waiting('path','Still being written','Stories from this part of the journey will be here soon.')+readMeanwhile();$("#section-pages").hidden=total<2;$("#section-pages").innerHTML=`<button type="button" data-page="${currentPage-1}" ${currentPage===1?'disabled':''}>← Previous</button><span>Page ${currentPage} of ${total}</span><button type="button" data-page="${currentPage+1}" ${currentPage===total?'disabled':''}>Next →</button>`;};$("#section-pages").onclick=e=>{const b=e.target.closest("[data-page]");if(b){currentPage=Number(b.dataset.page);drawSection();$("#section-list").scrollIntoView({block:"start"});}};drawSection();
  },

  entry() {
    const e = J.entries.find(x => x.id === params.get("id"));
    if (!e) { $("#main").innerHTML = notFound("entry"); return; }
    const outline = $('.story-loading');
    // Keep using the photo link that is already downloading instead of starting over.
    const early = window.storyEarlyPhoto, cover = J.photos[e.cover];
    if (early && cover?.path === early.path) cover.src = early.src;
    document.title = `${e.titleText ?? e.title} | ${J.site.title}`;
    document.querySelector('meta[name="description"]')?.setAttribute('content',String(e.excerpt||'').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').slice(0,200)||'A story from Along the Way.');
    $('#main').innerHTML=window.JournalReader.article(e,{journal:J,journey:Journey,ordered:orderedEntries});
    settleStory(outline);
  },

  about() {
    if(window.JournalFamilyAlbum){$('#main').innerHTML=window.JournalFamilyAlbum.markup(config, albumGroups, albumUnavailable);focusFamilyPhoto=window.JournalFamilyAlbum.bind(publicPhotos, albumGroups);document.title='About Us | Along the Way';return;}
    document.title='About Us | Along the Way';
    const photo=config.aboutPhoto||config.welcomePhoto;
    $('#main').innerHTML=`<header class="container narrow page-head"><p class="eyebrow">Hello, friends</p><h1>About Us</h1><p>${attr(config.aboutHeading||'A journey of faith, service, and becoming.')}</p></header><section class="container about-us ${photo?'with-photo':''}">${photo?img({src:photo,alt:config.aboutPhotoAlt||config.welcomePhotoAlt||'Our mission journey'},'about-portrait',true):''}<div class="prose"><h2>${attr(config.aboutNames||'Welcome to our little corner of the field.')}</h2>${(config.aboutParagraphs||['We are serving as mission leaders in San Diego, California, with The Church of Jesus Christ of Latter-day Saints.','Along the Way is where we share the moments, photographs, and lessons we want to remember from these years of service. Thank you for being part of the journey.']).map(text=>`<p>${attr(text)}</p>`).join('')}<p class="about-location">San Diego, California · Mission service</p><p><a class="btn" href="chapters/">Explore the journey ↗</a></p></div></section><section class="container narrow about-note"></section>`;
  },

  gallery() {
    const photos = allPhotos();
    let filter = visiblePeriods.some(p=>p.id===params.get("year")) ? params.get("year") : "all", shown = [];
    const dlg = $("#viewer"); let idx = 0, opener = null;
    $("#main").innerHTML = `<div class="container narrow page-head"><h1 data-site-copy="photos_title">Our Photographs</h1><p data-site-copy="photos_intro">The people, places, and everyday moments along the way.</p></div>
      <div class="container"><div class="gallery-toolbar"><label for="gallery-chapter"><span>Browse the journey</span><select id="gallery-chapter"></select></label><p id="gallery-count" role="status"></p></div>
      <div class="photo-grid photo-grid-large" id="grid"></div></div>`;
    const filters = $("#gallery-chapter");
    filters.innerHTML = [{ id: "all", title: "All photos" }, ...visiblePeriods].map(c => `<option value="${attr(c.id)}"${c.id===filter?" selected":""}>${attr(c.title)}</option>`).join("");
    function draw() {
      shown = photos.filter(p => filter === "all" || Journey.inPeriod(p.entry,filter));
      $("#grid").innerHTML = shown.map((p, i) => `<button class="thumb" data-i="${i}" aria-label="Open photo: ${attr(p.entry.titleText||p.entry.title)}">${img(p)}</button>`).join("") || (photos.length
        ? waiting('photos', 'No photos here yet', 'Pictures from this part of the journey will be here soon.')
        : waiting('photos', 'Photos are on their way', 'Pictures from our stories will be hung up here as we share them.', '<a class="btn btn-quiet" href="about/#our-family">See our family album</a>'));
      $("#grid").classList.toggle('is-empty', !shown.length);
      $(".gallery-toolbar").hidden = !photos.length;
      $("#gallery-count").textContent=`${shown.length} ${shown.length===1?'photograph':'photographs'}`;
    }
    function show(i) {
      if (!shown.length) return;
      idx = (i + shown.length) % shown.length; const p = shown[idx];
      const viewerImage=$('#v-img');if(viewerImage.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)viewerImage.animate([{opacity:.3,transform:'translateX(5px)'},{opacity:1,transform:'none'}],{duration:220,easing:'ease-out'});
      $("#v-count").textContent = `Photo ${idx+1} of ${shown.length}`; $("#v-img").src = p.src; $("#v-img").alt = p.alt;
      $("#v-cap").textContent = p.captionText ?? p.caption ?? "";
      $("#v-entry").textContent = p.entry.titleText ?? p.entry.title; $("#v-link").textContent="Read the story behind this photo →"; $("#v-sample").textContent = ""; $("#v-link").href = entryUrl(p.entry);
    }
    filters.addEventListener("change", () => { filter=filters.value; const url=new URL(location.href); if(filter==='all')url.searchParams.delete('year');else url.searchParams.set('year',filter);url.searchParams.delete('photo');rememberQuery(url);draw();reveal(); });
    $("#grid").addEventListener("click", e => { const b = e.target.closest(".thumb"); if (!b) return; opener = b; show(+b.dataset.i); dlg.showModal(); });
    $("#v-prev").onclick = () => show(idx - 1); $("#v-next").onclick = () => show(idx + 1); $("#v-close").onclick = () => dlg.close();
    dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });   // click backdrop to close
    dlg.addEventListener("close", () => opener && opener.focus());                // Escape closes natively
    dlg.addEventListener("keydown", e => { if (e.key === "ArrowLeft") show(idx - 1); if (e.key === "ArrowRight") show(idx + 1); });
    let touchStart = null;
    $("#v-img").addEventListener("touchstart", e => { touchStart = e.touches.length === 1 ? {x:e.touches[0].clientX,y:e.touches[0].clientY} : null; }, {passive:true});
    $("#v-img").addEventListener("touchend", e => {
      if (!touchStart || !e.changedTouches.length) return;
      const dx=e.changedTouches[0].clientX-touchStart.x, dy=e.changedTouches[0].clientY-touchStart.y;
      if (Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.5) show(idx+(dx<0?1:-1));
      touchStart=null;
    }, {passive:true});
    $("#v-img").addEventListener("touchcancel", () => {touchStart=null;}, {passive:true});
    draw();
    const wanted = shown.findIndex(p => p.id === params.get("photo"));            // deep link from home preview
    if (wanted >= 0) { show(wanted); dlg.showModal(); }
  }
};

/* ---------- scroll reveals (IntersectionObserver; content stays visible if anything fails) ---------- */
function reveal() {
  // Home stays readable immediately, including its opening and asynchronous stories.

  try {
    const sel = "#journal-content .journal-story, #journal-content .home-family-preview, #journal-content .journal-photo-strip>a, main > section:not(.journal-opening, .home-opening), .chapter-band .chapter-card, main .page-head, .entry-card, .chapter-card, .entry-head, .cover, .pn-wrap, .prose > *, .snap, .story-mini, .journey > li, .photo-grid .thumb, .map-wrap";
    const els = [...document.querySelectorAll(sel)].filter(el => !el.classList.contains("in") && !el.classList.contains("reveal"));
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add("in"); if (en.target.id === "map") en.target.classList.add("drawn"); io.unobserve(en.target); }
    }), { rootMargin: "0px 0px -8% 0px", threshold: .08 });
    // Anything already on screen stays put; only content further down fades in as it is reached.
    // Hiding visible content made the top of each page blink empty and then reappear.
    els.filter(el => el.getBoundingClientRect().top < innerHeight * .92).forEach(el => el.classList.add("in"));
    els.filter(el => !el.classList.contains("in")).forEach(el => {
      const i = [...el.parentElement.children].indexOf(el);
      el.style.setProperty("--d", (el.closest(".stagger") || el.matches(".entry-card,.chapter-card,.thumb")) ? Math.min(i, 5) * 70 + "ms" : "0ms");
      el.classList.add("reveal"); io.observe(el);
    });
    setTimeout(() => document.querySelectorAll(".reveal:not(.in)").forEach(el => el.classList.add("in")), 4000); // safety net
    setTimeout(() => $("#map")?.classList.add("drawn"), 4500);
  } catch (err) { document.querySelectorAll(".reveal").forEach(el => el.classList.add("in")); }
}
buildChrome();
if (publicPhotos) {
  publicPhotos.rows.then(values => {
    albumUnavailable = !values;
    albumGroups = values ? window.JournalFamilyPhotos.groups(values) : [];
    const stack = $('#home-family-album');
    if (stack) stack.innerHTML = homeFamilyMarkup();
    else if (['about','story'].includes(document.body.dataset.page)) pages.about();
    updateSitePreview();
    publicPhotos.apply();
  });
}
if (siteCopy && window.JournalBackend?.configured) {
  Promise.resolve()
    .then(() => siteCopy.read(window.JournalBackend.connect()))
    .then(values => {
      siteCopyValues = values;
    })
    .catch(() => { /* The built-in text stays visible if overrides cannot be loaded. */ })
    .finally(() => {
      updateSitePreview();
    });
}
let shownStory='';
// Swapping the outline mid-flight would cut off the photo travelling from the tapped card.
const travelDone=()=>Promise.resolve(window.storyTravel).catch(()=>{});
if(window.JournalBackend?.configured&&!['about','story'].includes(document.body.dataset.page)){
  const page=document.body.dataset.page;
  fetching=true;
  if(['home','story','chapters','about'].includes(page)){
    const entries=J.entries,photos=J.photos;J.entries=[];J.photos={};newestFirst=[];orderedEntries=[];pages[page]();J.entries=entries;J.photos=photos;
    // Keep the complete introduction; populate lower sections after the request.
  }else if(page==='entry'&&$('.story-loading')){
    // Open at once if this tab already has the story; the request below checks for edits.
    if(window.JournalBackend.recentJournal()&&storyContents(params.get('id'))){
      orderedEntries=[...J.entries].sort(byDate);
      shownStory=storyContents(params.get('id'));
      await travelDone();
      pages.entry();
    }
  }else{
    const titles={story:'About Us',chapters:'The Journey',entries:'The Journey',gallery:'Our Photographs',about:'About Us',chapter:'The Journey',entry:'Along the Way'};
    $('#main').innerHTML=`<header class="container narrow page-head"><h1>${titles[page]||'Along the Way'}</h1></header>`;
  }
  updateSitePreview();
  publicPhotos?.apply();
  $('#main').setAttribute('aria-busy','true');
  try{await window.JournalBackend.publishedJournal();}
  catch (_) {
    if(shownStory){$('#main').setAttribute('aria-busy','false');initReadingProgress();return;}
    const retry = '<button class="text-button" type="button" onclick="location.reload()">Try again</button>';
    const status = $('.home-journal-status');
    $('.story-loading')?.remove();
    if (status) {
      status.innerHTML = `The entries could not be loaded. ${retry}`;
    } else {
      $('#main').insertAdjacentHTML('beforeend', `<p class="container connection-note" role="status">The stories could not be retrieved. Please check your connection. ${retry}</p>`);
    }
    $('#main').setAttribute('aria-busy', 'false');
    return;
  }
  fetching=false;$('#main').setAttribute('aria-busy','false');
}
visiblePeriods=Journey.visiblePeriods();
chapters=[...J.chapters].sort((a,b)=>a.order-b.order);
orderedEntries=[...J.entries].sort(byDate);newestFirst=[...J.entries].sort((a,b)=>byDate(b,a));
if(window.JournalBackend?.configured&&!sitePreview&&!['about','story'].includes(document.body.dataset.page))window.JournalReader.rememberOpenings(J,Journey);
await travelDone();
if(!shownStory||shownStory!==storyContents(params.get('id')))pages[document.body.dataset.page]();
updateSitePreview();
publicPhotos?.apply();
// Restore after asynchronous loading has rebuilt the list on a Back navigation.
if(browsePage){
  window.addEventListener('pagehide',()=>{try{sessionStorage.setItem('along-the-way-scroll:'+location.href,String(window.scrollY));}catch(_){}});
  try{if(window.performance?.getEntriesByType('navigation')[0]?.type==='back_forward'){
    const y=Number(sessionStorage.getItem('along-the-way-scroll:'+location.href)||0);
    requestAnimationFrame(()=>window.scrollTo(0,y));
  }}catch(_){}
}

reveal();

function initReadingProgress() {
  const article = $("article.entry");
  if (document.body.dataset.page !== "entry" || !article) return;
  const track = document.createElement("div");
  track.className = "reading-progress"; track.setAttribute("aria-hidden", "true");
  track.innerHTML = '<span></span>'; document.body.append(track);
  const bar=track.querySelector("span"); let pending=false;
  const update=()=>{
    const top=article.getBoundingClientRect().top+window.scrollY;
    const distance=Math.max(1,article.offsetHeight-window.innerHeight);
    bar.style.transform=`scaleX(${Math.min(1,Math.max(0,(window.scrollY-top)/distance))})`;
    pending=false;
  };
  const queue=()=>{if(!pending){pending=true;requestAnimationFrame(update);}};
  window.addEventListener("scroll",queue,{passive:true}); window.addEventListener("resize",queue);
  document.querySelectorAll(".entry img").forEach(im=>im.addEventListener("load",queue,{once:true}));
  document.fonts?.ready.then(queue); update();
}
initReadingProgress();

})();
