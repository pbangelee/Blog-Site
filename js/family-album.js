/* About Us: a short welcome, four photo tiles, and a viewer for each group of family photographs.
   No identity or relationship labels are inferred. */
window.JournalFamilyAlbum=(()=>{
  const photos=window.JOURNAL_FAMILY_PHOTOS||[];
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Which photograph fronts each tile (a photo number from family-photos.js; the first photo of the group is used if none is set)
  const covers={us:'family-01','original-kids':'family-09',grandkids:'family-13'};

  function markup(config={}, groups=[], unavailable=false){
    if(!photos.length)return '<section class="container narrow page-head"><h1 data-site-copy="about_title">About Us</h1><p>Family photographs will appear here when we share them.</p></section>';
    const hero=(config.aboutPhoto&&photos.find(p=>p.src===config.aboutPhoto))||photos.find(p=>p.id==="family-01")||photos[0];
    const tiles=groups.filter(g=>g.photos.length).map(g=>{
      const p=g.photos.find(photo=>photo.id===covers[g.id])||g.photos[0],n=g.photos.length;
      return `<button type="button" class="about-tile" data-open-group="${esc(g.id)}" aria-label="${esc(g.title)}, ${n} ${n===1?'photograph':'photographs'}. Open the photographs.">
        <span class="about-tile-photo"><img data-site-photo="${esc(p.id)}" ${p.thumb?`src="${esc(p.thumb)}" srcset="${esc(p.thumb)} ${p.smallWidth}w, ${esc(p.src)} ${p.largeWidth}w" sizes="(max-width:900px) 46vw, 280px"`:''} width="${p.width}" height="${p.height}" alt="" loading="lazy" decoding="async"></span>
        <span class="about-tile-label"><span class="about-tile-name">${esc(g.title)}</span><span class="about-tile-count">${n} ${n===1?'photo':'photos'} <span aria-hidden="true">→</span></span></span>
      </button>`;}).join('');
    return `<div class="about-page">
      <header class="container about-welcome">
        <div class="about-welcome-copy">
          <p class="eyebrow">Hello, friends</p>
          <h1 data-site-copy="about_title">About Us</h1>
          <p class="about-lede" data-site-copy="about_intro">${esc(config.aboutHeading)}</p>
          <div class="about-letter"><div data-site-copy="about_body">${(config.aboutParagraphs||[]).map(t=>`<p>${esc(t)}</p>`).join('')}</div>${config.aboutNames?`<p class="about-sign">${esc(config.aboutNames)}</p>`:''}</div>
          <a class="family-album-link" href="#our-family">Meet our family <span aria-hidden="true">↓</span></a>
        </div>
        ${hero?`<figure class="about-welcome-photo"><img data-site-photo="about" src="${esc(hero.src)}" width="${hero.width}" height="${hero.height}" alt="${esc(hero.alt)}" fetchpriority="high" decoding="async"></figure>`:''}
      </header>
      <section class="container about-people" id="our-family" aria-labelledby="about-people-heading">
        <div class="about-people-head"><div><p class="eyebrow">The people along the way</p><h2 id="about-people-heading" data-site-copy="about_family_heading">Our family</h2></div></div>
        <div class="about-tiles">${tiles}${unavailable?'<p>Family photos are temporarily unavailable.</p>':''}</div>
      </section>
      <section class="container narrow about-signoff">
        <span class="about-hand">Along the way, together.</span>
        <p data-site-copy="about_closing">${esc(config.familyClosing)}</p>
        <a class="btn" href="chapters.html">Continue to the journey <span aria-hidden="true">↗</span></a>
        
      </section>
    </div>
    <dialog id="family-viewer" class="family-viewer" aria-labelledby="family-viewer-heading"><div class="family-viewer-toolbar"><h2 id="family-viewer-heading">Family photograph</h2><button type="button" id="family-viewer-close" class="v-btn">Close ×</button></div><p id="family-viewer-count" role="status" aria-live="polite"></p><figure><img id="family-viewer-image" alt=""><figcaption id="family-viewer-caption"></figcaption></figure><p id="family-photo-error" role="alert" hidden>This photograph could not load. <button type="button" id="family-photo-retry" class="v-btn">Try again</button></p><div class="family-viewer-controls"><button type="button" id="family-viewer-prev" class="v-btn">← Previous</button><button type="button" id="family-viewer-next" class="v-btn">Next →</button></div></dialog>`;
  }

  function bind(publicPhotos, groups){
    const $=s=>document.querySelector(s),dialog=$('#family-viewer');if(!dialog)return;
    const image=$('#family-viewer-image');let current,opener=null,touch=null,viewerGroup=groups[0]?.id,active=[];
    function show(next){
      const position=((next%active.length)+active.length)%active.length;current=active[position];const p=current;
      $('#family-viewer-prev').disabled=active.length<2;$('#family-viewer-next').disabled=active.length<2;
      $('#family-photo-error').hidden=true;image.hidden=false;if(p.src)image.src=p.src;else image.removeAttribute('src');image.alt=p.alt;
      image.dataset.sitePhoto=p.id;
      publicPhotos?.show(image, p.id);
      const caption=$('#family-viewer-caption');
      caption.textContent=p.caption||'';
      caption.hidden=!p.caption;
      $('#family-viewer-heading').textContent=groups.find(g=>g.id===viewerGroup)?.title||'Family photograph';
      $('#family-viewer-count').textContent=`Photo ${position+1} of ${active.length}`;
    }
    function openGroup(id,trigger){
      const g=groups.find(x=>x.id===id);if(!g||!g.photos.length)return;
      opener=trigger||null;viewerGroup=id;active=[...g.photos];show(0);if(!dialog.open)dialog.showModal();
    }
    document.querySelectorAll('[data-open-group]').forEach(b=>b.addEventListener('click',()=>openGroup(b.dataset.openGroup,b)));
    $('#family-viewer-close').onclick=()=>dialog.close();
    $('#family-viewer-prev').onclick=()=>show(active.indexOf(current)-1);
    $('#family-viewer-next').onclick=()=>show(active.indexOf(current)+1);
    dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
    dialog.addEventListener('close',()=>opener?.focus());
    dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();show(active.indexOf(current)+(e.key==='ArrowLeft'?-1:1));}});
    image.addEventListener('error',()=>{image.hidden=true;$('#family-photo-error').hidden=false;});
    $('#family-photo-retry').onclick=()=>show(active.indexOf(current));
    image.addEventListener('touchstart',e=>{touch=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;},{passive:true});
    image.addEventListener('touchend',e=>{if(!touch||!e.changedTouches.length)return;const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5)show(active.indexOf(current)+(dx<0?1:-1));touch=null;},{passive:true});
    image.addEventListener('touchcancel',()=>touch=null,{passive:true});
    // Links from the homepage stack (about.html?group=...) open that group straight away
    try{const g=new URLSearchParams(location.search).get('group');if(g)openGroup(g,document.querySelector(`[data-open-group="${CSS.escape(g)}"]`));}catch(e){}
    return slot => {
      if (!slot) {
        if (dialog.classList.contains('family-viewer-preview')) dialog.removeAttribute('open');
        return false;
      }
      const group = groups.find(group => group.photos.some(photo => photo.id === slot));
      if (!group) return false;
      if (dialog.open && viewerGroup === group.id && current?.id === slot) return true;
      opener = null;
      viewerGroup = group.id;
      active = [...group.photos];
      show(active.findIndex(photo => photo.id === slot));
      // Keep keyboard focus in the Writing Room field while the preview opens.
      if (!dialog.open) {
        dialog.classList.add('family-viewer-preview');
        dialog.setAttribute('open', '');
      }
      return true;
    };
  }
  return {markup,bind};
})();
