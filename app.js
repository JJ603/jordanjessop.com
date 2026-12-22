(() => {
  "use strict";
  const content = window.SITE_CONTENT;
  const media = window.SITE_MEDIA;
  const main = document.querySelector("#main");
  const lightbox = document.querySelector("#lightbox");
  const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const imageSource = src => {
    src = String(src || "");
    return /^(?:assets\/|data:image\/(?:jpeg|png|webp|gif);base64,|https:\/\/)/i.test(src) ? esc(src) : "";
  };
  const gallery = id => (media.galleries[id] || []).filter(p => imageSource(p.src));
  const tags = values => '<div class="tag-list">'+values.map(t=>'<span class="tag">'+esc(t)+'</span>').join("")+'</div>';
  const hero = (page,title,desc,actions="") => '<section class="hero"><img class="hero-image" src="'+imageSource(media.backgrounds[page]||"assets/landscape.jpg")+'" alt="" aria-hidden="true"><div class="hero-inner"><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p>'+(actions?'<div class="hero-actions">'+actions+'</div>':"")+'</div></section>';
  const jobCard = j => '<a class="job-card" data-role="'+esc(j.id)+'" href="#fieldwork/'+esc(j.id)+'"><div class="job-top"><span class="job-domain">'+esc(j.domain)+'</span><span class="job-date">'+esc(j.dates)+'</span></div><h3>'+esc(j.title)+'</h3><div class="org">'+esc(j.organization)+(j.unit?' · '+esc(j.unit):"")+' · '+esc(j.location)+'</div><p class="role-summary">'+esc(j.summary)+'</p><div class="job-bottom">'+tags(j.topics)+'<span class="gallery-link">View role & fieldwork'+(gallery(j.id).length?' ('+gallery(j.id).length+')':"")+'</span></div></a>';
  const edu = () => content.education.map(e=>'<div class="degree"><strong>'+esc(e.degree)+'</strong><p>'+esc(e.school)+' · '+esc(e.date)+'</p><p>'+esc(e.detail)+'</p></div>').join("");
  const pubs = () => content.publications.map(p=>'<div class="pub"><h3>'+esc(p.title)+'</h3><p>'+esc(p.citation)+'</p><p>'+esc(p.detail)+'</p></div>').join("");
  const resume = () => hero("resume","Jordan Jessop",content.tagline,'<a class="btn btn-light" href="#about">About me</a><button class="btn btn-outline" id="jump-experience">Explore experience</button>')+
    '<div class="shell resume-layout"><aside class="resume-side"><div><span class="eyebrow">Professional profile</span><h2>Science grounded in the field.</h2><p>'+esc(content.summary)+'</p></div><section class="side-section"><h3>Areas of expertise</h3>'+tags(content.expertise)+'</section><section class="side-section"><h3>Education</h3>'+edu()+'</section></aside><section id="experience"><div class="heading-row"><h2>Professional experience</h2><p>Select a position to explore responsibilities and fieldwork.</p></div><div class="career">'+content.jobs.map(jobCard).join("")+'</div><section class="resume-lower"><h2>Selected research</h2>'+pubs()+'</section><section class="resume-lower"><h2>Recognition</h2><ul class="awards">'+content.awards.map(a=>'<li>'+esc(a)+'</li>').join("")+'</ul></section></section></div>';
  const about = () => hero("about","About me","Connecting ecological science with the work of restoring and conserving natural systems.")+
    '<div class="shell content-grid"><section class="prose"><h2>From research to restoration.</h2>'+content.about.map(p=>'<p>'+esc(p)+'</p>').join("")+'<a class="btn" href="#resume">Explore my résumé</a></section><aside class="panel"><h3>At a glance</h3><p>'+esc(content.location)+'</p><div class="side-section"><h3>Education</h3>'+edu()+'</div><div class="side-section"><h3>Areas of expertise</h3>'+tags(content.expertise)+'</div>'+(content.contact?'<div class="side-section"><h3>Contact</h3><a class="textlink" href="mailto:'+esc(content.contact)+'">'+esc(content.contact)+'</a></div>':"")+'</aside></div>';
  const collection = (id,title,description) => {
    const ph=gallery(id);return '<a class="collection" data-role="'+esc(id)+'" href="#fieldwork/'+esc(id)+'"><div class="collection-image '+(!ph.length?'empty':"")+'">'+(ph.length?'<img src="'+imageSource(ph[0].src)+'" alt="'+esc(ph[0].alt||title)+'" loading="lazy">':'<img class="sigil" src="assets/logo.png" alt="">')+'</div><div class="collection-info"><h3>'+esc(title)+'</h3><p>'+esc(description)+'</p><small>'+ (ph.length?ph.length+' '+(ph.length===1?"photograph":"photographs"):"Gallery coming soon")+'</small></div></a>';
  };
  const photography = () => hero("photography","Photography","A visual record of fieldwork, ecological observation, and time outdoors.")+
    '<div class="shell"><section class="collection-section"><h2 class="subheading">Fieldwork collections</h2><div class="gallery-list">'+content.jobs.map(j=>collection(j.id,j.title,j.organization)).join("")+'</div></section><section><h2 class="subheading">Personal photography</h2><div class="gallery-list">'+collection("personal","Nature & landscapes","Outdoors, travel, and the natural world.")+'</div></section></div>';
  const jobDetail = id => {
    const j=content.jobs.find(x=>x.id===id);
    if(!j && id!=="personal") return notFound();
    const photos = gallery(id);
    return '<section class="detail-header" id="detail-header"><div class="shell"><div class="breadcrumb"><a href="#resume">Résumé</a><span>/</span><a href="#photography">Photography</a><span>/</span><span>'+esc(j?j.domain:"Personal")+'</span></div><h1>'+esc(j?j.title:"Nature & landscapes")+'</h1><div class="org">'+esc(j?j.organization+" · "+j.dates:"Personal photography")+'</div><p class="role-summary">'+esc(j?j.summary:"Photographs from time outdoors, travel, and the natural world.")+'</p></div></section><div class="shell detail-body"><div><h2>'+esc(j?"Fieldwork gallery":"Photo gallery")+'</h2>'+
    (photos.length?'<div class="photo-grid">'+photos.map((p,i)=>'<button class="photo-tile" data-photo="'+i+'" aria-label="View photograph '+(i+1)+': '+esc(p.alt||p.caption||"Fieldwork")+'"><img loading="lazy" src="'+imageSource(p.src)+'" alt="'+esc(p.alt||p.caption||"Fieldwork photograph")+'">'+(p.caption?'<span>'+esc(p.caption)+'</span>':"")+'</button>').join("")+'</div>':'<div class="empty-gallery"><div><img src="assets/logo.png" alt=""><h3>Photographs coming soon</h3><p>Original '+(j?"fieldwork":"personal")+' photographs will be added to this collection.</p></div></div>')+
    '<div class="gallery-footer"><a class="btn btn-outline" href="#resume">Return to résumé</a><a class="btn btn-outline" href="#photography">All photo galleries</a></div></div>'+
    (j?'<aside class="project-details"><h3>About the role</h3><ul>'+j.details.map(d=>'<li>'+esc(d)+'</li>').join("")+'</ul>'+tags(j.topics)+'</aside>':"")+'</div>';
  };
  const ideas = () => hero("ideas","Scientific ideas","Notes on ecological systems, restoration science, and the questions that emerge from applied work.")+
    '<div class="shell content-grid"><section><h2 class="subheading">Field notes & essays</h2>'+(content.ideas.length?'<div class="article-list">'+content.ideas.map(a=>'<a href="#idea/'+esc(a.id)+'" class="article-card"><span class="eyebrow">'+esc(a.date)+'</span><h3>'+esc(a.title)+'</h3><p>'+esc(a.excerpt)+'</p></a>').join("")+'</div>':'<div class="empty-writing"><h3>Writing coming soon.</h3><p>This space is reserved for future scientific essays, commentary, and explorations of ecological questions.</p></div>')+'</section><aside class="panel"><h3>Published research</h3>'+pubs()+'</aside></div>';
  const article = id => {const a=content.ideas.find(x=>x.id===id);return a?'<article class="shell essay"><div class="breadcrumb"><a href="#ideas">Scientific ideas</a><span>/</span><span>'+esc(a.date)+'</span></div><h1>'+esc(a.title)+'</h1><p><em>'+esc(a.excerpt)+'</em></p>'+a.paragraphs.map(p=>'<p>'+esc(p)+'</p>').join("")+'</article>':notFound()};
  const notFound = () => '<div class="shell"><h1>Page not found</h1><p style="margin:20px 0">This page may have been moved or renamed.</p><a class="btn" href="#resume">Return to résumé</a></div>';
  let currentRoute = "";
  let activePhotos = [], activePhoto = 0;
  function render(route, focus) {
    const [page,id]=route.split("/");
    main.innerHTML=page==="resume"?resume():page==="about"?about():page==="photography"?photography():page==="ideas"?ideas():page==="fieldwork"?jobDetail(id):page==="idea"?article(id):notFound();
    const active = page==="fieldwork"?(id==="personal"?"photography":"resume"):page==="idea"?"ideas":page;
    document.querySelectorAll("#navigation a").forEach(a=>{const yes=a.hash==="#"+active;a.classList.toggle("active",yes);yes?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current")});
    const roles=content.jobs.find(j=>j.id===id);
    const titles={resume:"Résumé",about:"About",photography:"Photography",ideas:"Scientific Ideas",fieldwork:roles?.title||"Photo gallery",idea:content.ideas.find(a=>a.id===id)?.title||"Scientific Ideas"};
    document.title=(titles[page]||"Page")+" | Jordan Jessop";
    currentRoute=route;
    if(page==="fieldwork") activePhotos=gallery(id);
    document.querySelector("#jump-experience")?.addEventListener("click",()=>document.querySelector("#experience").scrollIntoView({behavior:reducedMotion()?"auto":"smooth",block:"start"}));
    document.querySelectorAll("[data-photo]").forEach(btn=>btn.addEventListener("click",()=>{activePhoto=Number(btn.dataset.photo);showPhoto();lightbox.showModal()}));
    if(focus) main.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:"instant"});
  }
  function routeFromHash(){return location.hash.slice(1)||"resume"}
  function navigate(route, sharedEl=null, focus=true) {
    if(route===currentRoute)return;
    if(lightbox.open)lightbox.close();
    const wantsShared=sharedEl && route.startsWith("fieldwork/");
    if(!reducedMotion() && document.startViewTransition){
      if(wantsShared) sharedEl.style.viewTransitionName="job-focus";
      const transition=document.startViewTransition(()=>{
        render(route,focus);
        if(wantsShared){const detail=document.querySelector("#detail-header");if(detail)detail.style.viewTransitionName="job-focus"}
      });
      transition.finished.then(()=>{const detail=document.querySelector("#detail-header");if(detail)detail.style.viewTransitionName="";if(sharedEl)sharedEl.style.viewTransitionName=""}).catch(()=>{});
    } else {render(route,focus);if(!reducedMotion()){main.classList.remove("view-fade");void main.offsetWidth;main.classList.add("view-fade")}}
  }
  document.addEventListener("click", e=>{
    const link=e.target.closest('a[href^="#"]');
    if(!link||link.classList.contains("skip")||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();const route=link.hash.slice(1)||"resume";if(route===currentRoute)return;history.pushState(null,"","#"+route);navigate(route,link.closest("[data-role]"));
  });
  addEventListener("popstate",()=>navigate(routeFromHash()));
  addEventListener("hashchange",()=>{if(location.hash!=="#main")navigate(routeFromHash())});
  function showPhoto(){const p=activePhotos[activePhoto];if(!p)return;lightbox.querySelector("figure img").src=p.src;lightbox.querySelector("figure img").alt=p.alt||p.caption||"Photograph";lightbox.querySelector("figcaption").textContent=(p.caption||p.alt||"")+(activePhotos.length>1?" · "+(activePhoto+1)+" of "+activePhotos.length:"");lightbox.querySelector(".prev").disabled=activePhoto===0;lightbox.querySelector(".next").disabled=activePhoto===activePhotos.length-1}
  const movePhoto=delta=>{const next=activePhoto+delta;if(next>=0&&next<activePhotos.length){activePhoto=next;showPhoto()}};
  lightbox.querySelector(".close").onclick=()=>lightbox.close();
  lightbox.querySelector(".prev").onclick=()=>movePhoto(-1);
  lightbox.querySelector(".next").onclick=()=>movePhoto(1);
  lightbox.addEventListener("click",e=>{if(e.target===lightbox)lightbox.close()});
  lightbox.addEventListener("keydown",e=>{if(e.key==="ArrowLeft")movePhoto(-1);if(e.key==="ArrowRight")movePhoto(1)});
  render(routeFromHash(),false);
})();
