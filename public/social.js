'use strict';
/* Bagian "Voltix di Instagram & TikTok" di beranda. Isi diatur dari /admin → Instagram & TikTok. */
(function(){
  const sec=document.getElementById('sosmed');
  if(!sec)return;
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const IG=/^https:\/\/www\.instagram\.com\/(p|reel|tv)\/([\w-]{5,40})\/$/;
  const TT=/^https:\/\/www\.tiktok\.com\/@[\w.]{1,40}\/(video|photo)\/(\d{8,25})$/;
  const embedSrc=p=>{
    let m;
    if(p.platform==='instagram'&&(m=IG.exec(p.url)))return 'https://www.instagram.com/'+m[1]+'/'+m[2]+'/embed/';
    if(p.platform==='tiktok'&&(m=TT.exec(p.url)))return m[1]==='video'?'https://www.tiktok.com/player/v1/'+m[2]+'?description=1&music_info=1&rel=0':'https://www.tiktok.com/embed/v2/'+m[2];
    return '';
  };
  const ICON={
    instagram:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.4" cy="6.6" r="1.3" fill="currentColor"/></svg>',
    tiktok:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.6 3c.3 2.2 1.6 3.7 3.9 3.9v3.1c-1.4.1-2.7-.3-3.9-1.1v6.3c0 3.5-2.6 5.8-5.8 5.8-3.3 0-5.6-2.6-5.6-5.6 0-3.4 2.9-5.9 6.4-5.4v3.2c-1.6-.4-3.2.6-3.2 2.2 0 1.3 1 2.4 2.4 2.4 1.5 0 2.6-1 2.6-2.8V3h3.2z"/></svg>'
  };
  const NAME={instagram:'Instagram',tiktok:'TikTok'};
  const handle=u=>{const m=/(?:instagram\.com\/|tiktok\.com\/@)([\w.]+)/.exec(u||'');return m?'@'+m[1]:'';};
  let done=false;
  function render(c){
    if(done||!c||!c.social)return;
    const s=c.social;
    const posts=(Array.isArray(s.posts)?s.posts:[]).filter(p=>p&&p.active!==false&&embedSrc(p));
    const profiles=['instagram','tiktok'].filter(k=>/^https:\/\/www\.(instagram|tiktok)\.com\//.test(s[k]||''));
    if(!posts.length&&!profiles.length)return;
    done=true;
    const prof=sec.querySelector('.sm-profiles');
    prof.innerHTML=profiles.map(k=>'<a class="sm-follow sm-'+k+'" href="'+esc(s[k])+'" target="_blank" rel="noopener">'+ICON[k]+'<span>Ikuti '+esc(handle(s[k])||'Voltix')+'<small>di '+NAME[k]+'</small></span></a>').join('');
    const kinds=[...new Set(posts.map(p=>p.platform))];
    const tabs=sec.querySelector('.sm-tabs');
    if(kinds.length>1){
      tabs.innerHTML='<button class="on" data-f="all">Semua</button>'+kinds.map(k=>'<button data-f="'+k+'">'+ICON[k]+NAME[k]+'</button>').join('');
      tabs.hidden=false;
    }
    const row=sec.querySelector('.sm-row');
    row.innerHTML=posts.map(p=>{
      const tall=p.platform==='tiktok'||p.kind==='reel';
      return '<article class="sm-card sm-'+p.platform+(tall?' sm-tall':'')+'" data-p="'+p.platform+'">'
        +'<div class="sm-frame" data-src="'+esc(embedSrc(p))+'"><span class="sm-load">'+ICON[p.platform]+'Memuat '+NAME[p.platform]+'…</span></div>'
        +'<div class="sm-meta">'+(p.caption?'<p>'+esc(p.caption)+'</p>':'')+'<a href="'+esc(p.url)+'" target="_blank" rel="noopener">'+ICON[p.platform]+'Buka di '+NAME[p.platform]+' ↗</a></div></article>';
    }).join('');
    row.hidden=!posts.length;
    sec.querySelector('.sm-nav').hidden=posts.length<2;
    sec.hidden=false;
    /* iframe baru dimuat saat kartunya mendekati layar, supaya beranda tetap ringan */
    const load=f=>{if(f.dataset.on)return;f.dataset.on='1';const p=f.closest('.sm-card').dataset.p;f.insertAdjacentHTML('beforeend','<iframe src="'+esc(f.dataset.src)+'" title="Konten '+NAME[p]+' Voltix" loading="lazy" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen scrolling="no"></iframe>');f.querySelector('iframe').addEventListener('load',()=>f.classList.add('ready'));};
    const frames=[...row.querySelectorAll('.sm-frame')];
    if('IntersectionObserver' in window){
      const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){load(e.target);io.unobserve(e.target);}}),{root:null,rootMargin:'300px 600px'});
      frames.forEach(f=>io.observe(f));
    }else frames.forEach(load);
    tabs.addEventListener('click',e=>{
      const b=e.target.closest('[data-f]');if(!b)return;
      tabs.querySelectorAll('[data-f]').forEach(x=>x.classList.toggle('on',x===b));
      row.querySelectorAll('.sm-card').forEach(c=>{c.hidden=b.dataset.f!=='all'&&c.dataset.p!==b.dataset.f;});
      row.scrollTo({left:0,behavior:'smooth'});
    });
    sec.querySelectorAll('.sm-nav button').forEach(b=>b.addEventListener('click',()=>{
      row.scrollBy({left:(b.dataset.d==='1'?1:-1)*Math.max(280,row.clientWidth*0.8),behavior:'smooth'});
    }));
  }
  if(window.vxContent)render(window.vxContent);
  document.addEventListener('vx:content',e=>render(e.detail));
})();
