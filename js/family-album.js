/* About Us: a postcard welcome, three arched album windows, an envelope sign-off, and a viewer for each group of family photographs.
   No identity or relationship labels are inferred. */
window.JournalFamilyAlbum=(()=>{
  const photos=window.JOURNAL_FAMILY_PHOTOS||[];
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Which photograph fronts each tile (a photo number from family-photos.js; the first photo of the group is used if none is set)
  const covers={us:'family-01','original-kids':'family-09',grandkids:'family-13'};

  function markup(config={}, groups=[], unavailable=false){
    if(!photos.length)return '<section class="container narrow page-head"><h1 data-site-copy="about_title">About Us</h1><p>Family photographs will appear here when we share them.</p></section>';
    const hero=(config.aboutPhoto&&photos.find(p=>p.src===config.aboutPhoto))||photos.find(p=>p.id==="family-01")||photos[0];
    const shown=groups.filter(g=>g.photos.length);
    const cover=g=>g.photos.find(photo=>photo.id===covers[g.id])||g.photos[0];
    const img=(p,sizes,cls='')=>`<img${cls?` class="${cls}"`:''} data-site-photo="${esc(p.id)}" ${p.thumb?`src="${esc(p.thumb)}" srcset="${esc(p.thumb)} ${p.smallWidth}w, ${esc(p.src)} ${p.largeWidth}w" sizes="${sizes}"`:''} width="${p.width}" height="${p.height}" alt="" loading="lazy" decoding="async">`;
    const arches=shown.map(g=>{const n=g.photos.length;
      return `<li><button type="button" class="arch" data-open-group="${esc(g.id)}" aria-label="${esc(g.title)}, ${n} ${n===1?'photograph':'photographs'}. Open the photographs.">
        <span class="arch-window">${img(cover(g),'(max-width:760px) 80vw, 300px')}</span>
        <span class="arch-name">${esc(g.title)}</span>
        <span class="arch-count">${n} ${n===1?'photo':'photos'} <span aria-hidden="true">→</span></span>
      </button></li>`;}).join('');
    return `<div class="about-page">
      <header class="container about-welcome">
        <article class="postcard">
          ${hero?`<figure class="postcard-front"><img data-site-photo="about" src="${esc(hero.src)}" width="${hero.width}" height="${hero.height}" alt="${esc(hero.alt)}" fetchpriority="high" decoding="async"></figure>`:''}
          <div class="postcard-back">
            <div class="postcard-corner" aria-hidden="true">
              <span class="postcard-stamp"><svg viewBox="0 0 40 40"><circle cx="20" cy="17" r="7"/><path d="M20 4v4M20 26v4M7 17h4M29 17h4M10.8 7.8l2.8 2.8M26.4 23.4l2.8 2.8M10.8 26.2l2.8-2.8M26.4 10.6l2.8-2.8"/><path class="sea" d="M4 35q4-3 8 0t8 0 8 0 8 0"/></svg><small>Along the Way</small></span>
              <svg class="postcard-postmark" viewBox="0 0 150 80"><circle cx="40" cy="40" r="33"/><circle cx="40" cy="40" r="25"/><text x="40" y="37" text-anchor="middle">WITH</text><text x="40" y="50" text-anchor="middle">LOVE</text><path d="M78 26q9-6 18 0t18 0 18 0 18 0M78 40q9-6 18 0t18 0 18 0 18 0M78 54q9-6 18 0t18 0 18 0 18 0"/></svg>
            </div>
            <p class="eyebrow">Hello, friends</p>
            <h1 data-site-copy="about_title">About Us</h1>
            <p class="about-lede" data-site-copy="about_intro">${esc(config.aboutHeading)}</p>
            <div class="about-letter"><div class="postcard-lines" data-site-copy="about_body">${(config.aboutParagraphs||[]).map(t=>`<p>${esc(t)}</p>`).join('')}</div><p class="about-sign" data-site-copy="about_sign">with love, the two of us</p></div>
            <a class="family-album-link" href="${esc(new URL('#our-family', location.href).href)}">Meet our family <span aria-hidden="true">↓</span></a>
          </div>
        </article>
      </header>
      <section class="container about-people" id="our-family" aria-labelledby="about-people-heading">
        <div class="arches-head">
          <p class="eyebrow" data-site-copy="about_family_eyebrow">The ones we love most</p>
          <h2 id="about-people-heading" data-site-copy="about_family_heading">Our family</h2>
        </div>
        <ul class="arches">${arches}</ul>${unavailable?'<p>Family photos are temporarily unavailable.</p>':''}
      </section>
      <section class="container about-signoff">
        <svg class="signoff-path" viewBox="0 0 240 52" width="240" height="52" aria-hidden="true" focusable="false">
          <path class="signoff-trail" d="M12 40 C54 8 96 46 128 24 S194 12 226 28"/>
          <circle cx="12" cy="40" r="5.5" fill="#a9b994"/>
          <path d="M226 30 l-7-13.5 a7.6 7.6 0 1 1 14 0z" fill="#a24d36"/><circle cx="226" cy="12.5" r="2.7" fill="#fbe7dd"/>
        </svg>
        <div class="signoff-copy">
          <span class="about-hand">Along the way, together.</span>
          <p data-site-copy="about_closing">${esc(config.familyClosing)}</p>
          <a class="signoff-button" href="chapters/">Continue to the journey <span class="signoff-arrow" aria-hidden="true">→</span></a>
        </div>
      </section>
    </div>
    <dialog id="family-viewer" class="family-viewer print-viewer" aria-labelledby="family-viewer-heading">
      <div class="family-viewer-toolbar"><div class="pv-title"><h2 id="family-viewer-heading">Family photograph</h2><p id="family-viewer-count" role="status" aria-live="polite"></p></div><button type="button" id="family-viewer-close" class="pv-round pv-close" aria-label="Close">✕</button></div>
      <div class="pv-stage">
        <button type="button" id="family-viewer-prev" class="pv-round" aria-label="Previous photo">←</button>
        <figure class="pv-print"><img id="family-viewer-image" alt=""><figcaption id="family-viewer-caption"></figcaption></figure>
        <button type="button" id="family-viewer-next" class="pv-round" aria-label="Next photo">→</button>
      </div>
      <p id="family-photo-error" role="alert" hidden>This photograph could not load. <button type="button" id="family-photo-retry" class="v-btn">Try again</button></p>
      <div class="pv-thumbs" id="family-viewer-thumbs"></div>
    </dialog>`;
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
      $('#family-viewer-count').textContent=`${position+1} of ${active.length}`;
      drawThumbs(position);
    }
    // Little prints under the big one: tap any to jump straight to it.
    let thumbsFor=null;
    function drawThumbs(position){
      const strip=$('#family-viewer-thumbs');if(!strip)return;
      strip.hidden=active.length<2;
      if(thumbsFor!==active){
        thumbsFor=active;
        strip.innerHTML=active.map((p,i)=>`<button type="button" class="pv-thumb" data-thumb="${i}" aria-label="Show photo ${i+1} of ${active.length}"><img data-site-photo="${esc(p.id)}" ${p.thumb||p.src?`src="${esc(p.thumb||p.src)}"`:''} alt="" loading="lazy" decoding="async"></button>`).join('');
        strip.querySelectorAll('img').forEach(img=>publicPhotos?.show(img,img.dataset.sitePhoto));
      }
      strip.querySelectorAll('.pv-thumb').forEach((b,i)=>{
        if(i===position){b.setAttribute('aria-current','true');b.scrollIntoView?.({block:'nearest',inline:'nearest'});}
        else b.removeAttribute('aria-current');
      });
    }
    function openGroup(id,trigger){
      const g=groups.find(x=>x.id===id);if(!g||!g.photos.length)return;
      opener=trigger||null;viewerGroup=id;active=[...g.photos];show(0);if(!dialog.open)dialog.showModal();
    }
    document.querySelectorAll('[data-open-group]').forEach(b=>b.addEventListener('click',()=>openGroup(b.dataset.openGroup,b)));
    $('#family-viewer-close').onclick=()=>dialog.close();
    $('#family-viewer-thumbs').addEventListener('click',e=>{const b=e.target.closest('[data-thumb]');if(b)show(Number(b.dataset.thumb));});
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
    // Links from the homepage stack (about/?group=...) open that group straight away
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
