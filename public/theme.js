'use strict';
(async function(){
  const WA='https://wa.me/6283893793285';
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeUrl=u=>{u=String(u||'').trim();if(!u)return '';if(/^(https?:\/\/|#|\?pesan=1$)/i.test(u))return u;return '';};
  const safeImg=u=>{u=String(u||'');return /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/uploads\/[\w.\-]+$/i.test(u)||/^\/api\/media\?p=uploads%2F[\w.\-]+$/i.test(u)||/^uploads\/[\w.\-]+\.(webp|jpe?g|png)$/i.test(u)?u:'';};

  /* Konten dari dashboard admin (content.json) */
  let content=null;
  const KEY='vx-content-v1';
  const getJson=async(src,ms)=>{const ac=new AbortController();const t=setTimeout(()=>ac.abort(),ms);try{const r=await fetch(src,{cache:'no-store',signal:ac.signal});if(r.ok&&/json/.test(r.headers.get('content-type')||'')){const j=await r.json();if(j&&!j.error&&Array.isArray(j.banners))return j;}}catch(e){}finally{clearTimeout(t);}return null;};
  /* coba API 2x; kalau gagal pakai konten terakhir yang tersimpan di browser,
     supaya banner yang sudah dihapus tidak muncul lagi saat server lambat/error */
  content=await getJson('/api/content',6000)||await getJson('/api/content?r='+Date.now(),6000);
  if(content){try{localStorage.setItem(KEY,JSON.stringify(content));}catch(e){}}
  else{try{content=JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){}}
  if(!content)content=await getJson('content.json?t='+Date.now(),4000);
  window.vxContent=content||null;
  document.dispatchEvent(new CustomEvent('vx:content',{detail:content||null}));
  if(content){
    const track=document.querySelector('#vx-carousel .vx-slides');
    const banners=(content.banners||[]).filter(b=>b&&b.active!==false&&safeImg(b.image));
    if(track){
      /* banner bawaan yang dihapus dari dashboard (selalu sisakan minimal 1 slide) */
      const hide=content.showDefaultBanners===false?null:(Array.isArray(content.hiddenDefaults)?content.hiddenDefaults:[]);
      const defs=[...track.querySelectorAll('[data-default-slide]')];
      const gone=defs.filter(s=>hide===null||hide.includes(s.dataset.defaultSlide));
      if(banners.length||gone.length<defs.length)gone.forEach(s=>s.remove());
    }
    if(track&&banners.length){
      const frag=document.createDocumentFragment();
      banners.forEach((b,n)=>{
        const link=safeUrl(b.link);const img=safeImg(b.image);
        const d=document.createElement('div');d.className='vx-slide vx-slide-promo';d.setAttribute('aria-roledescription','slide');d.setAttribute('aria-label',b.alt||'Promo');
        /* Banner di Vercel Blob diperkecil lewat optimasi gambar Vercel (ukuran sesuai layar); kalau gagal, kembali ke file asli. */
        const blob=/^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(img);
        const opt=w=>'/_vercel/image?url='+encodeURIComponent(img)+'&w='+w+'&q=75';
        const srcAttr=blob?' src="'+esc(opt(828))+'" srcset="'+esc(opt(640))+' 640w, '+esc(opt(828))+' 828w, '+esc(opt(1200))+' 1200w, '+esc(opt(1920))+' 1920w" sizes="(max-width:1240px) 100vw, 1200px" onerror="this.onerror=null;this.removeAttribute(\'srcset\');this.src=\''+esc(img)+'\'"':' src="'+esc(img)+'"';
        const bgSrc=blob?opt(640):img;
        /* teks alt dari nama file (mis. "download" atau kode acak) diganti teks yang jelas */
        const alt=(b.alt&&!/^(download|image|img|banner|untitled)$|^[0-9a-f]{6,}([ -][0-9a-f]{4,})+$/i.test(String(b.alt).trim()))?b.alt:'Promo Voltix Printing';
        const inner='<img class="vx-promo-bg" src="'+esc(bgSrc)+'" alt="" aria-hidden="true"'+(n?' loading="lazy"':'')+'><img class="vx-promo-img"'+srcAttr+' alt="'+esc(alt)+'" width="1600" height="693"'+(n?' loading="lazy"':' fetchpriority="high"')+'>';
        d.innerHTML=link?(link==='?pesan=1'?'<a href="?pesan=1" data-order-open aria-haspopup="dialog" aria-controls="order-dialog">'+inner+'</a>':'<a href="'+esc(link)+'"'+(/^https?:/.test(link)?' target="_blank" rel="noopener noreferrer"':'')+'>'+inner+'</a>'):inner;
        frag.appendChild(d);
      });
      track.appendChild(frag); /* slide utama dulu, lalu banner dari dashboard */
    }
    const row=document.querySelector('#cetak-favorit .vx-fav-row');
    const prods=(content.products||[]).filter(p=>p&&p.active!==false&&safeImg(p.image)&&p.name);
    if(row&&prods.length){
      const frag=document.createDocumentFragment();
      prods.forEach(p=>{
        const a=document.createElement('article');a.className='vx-fav-card vx-dyn';
        const shop=safeUrl(p.shopee);
        a.innerHTML='<button type="button" class="vx-fav-img" data-order-open data-dyn-product="'+esc(p.product)+'" aria-label="Pesan '+esc(p.name)+'">'+(p.badge?'<span class="vx-new">'+esc(p.badge)+'</span>':'')+'<img src="'+esc(safeImg(p.image))+'" alt="'+esc(p.name)+'" loading="lazy" decoding="async"></button><h3>'+esc(p.name)+'</h3><p>'+esc(p.category||'')+'</p><div class="vx-dyn-actions"><button type="button" class="vx-price" data-order-open data-dyn-product="'+esc(p.product)+'">'+esc(p.price||'Tanya harga')+'</button>'+(/^https?:\/\/([\w-]+\.)*shopee\.co\.id\//i.test(shop)?'<a class="vx-shopee-mini" href="'+esc(shop)+'" target="_blank" rel="noopener noreferrer">Shopee ↗</a>':'')+'</div>';
        frag.appendChild(a);
      });
      row.insertBefore(frag,row.firstChild);
      row.classList.add('vx-fav-scroll');
    }
  }
  /* Klik produk dinamis: isi produk di formulir pesanan sebelum dialog dibuka */
  document.addEventListener('click',e=>{
    const t=e.target.closest('[data-dyn-product]');if(!t)return;
    const sel=document.getElementById('product');const v=t.getAttribute('data-dyn-product');
    if(sel&&v&&[...sel.options].some(o=>o.value===v||o.text===v)){sel.value=v;sel.dispatchEvent(new Event('change',{bubbles:true}));}
  },true);

  /* Carousel hero */
  const car=document.getElementById('vx-carousel');
  if(car)car.classList.remove('vx-loading');
  if(car){
    const track=car.querySelector('.vx-slides');const slides=[...car.querySelectorAll('.vx-slide')];const dots=car.querySelector('.vx-dots');
    let i=0,timer;
    slides.forEach((s,n)=>{s.setAttribute('aria-label',(n+1)+' dari '+slides.length);const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-label','Slide '+(n+1));b.addEventListener('click',()=>{go(n);restart();});dots.appendChild(b);});
    const mq=matchMedia('(max-width:640px)');function fit(){if(mq.matches){const h=slides[i].offsetHeight;track.style.height=h+'px';car.classList.toggle('is-short',h<380);}else{track.style.height='';car.classList.remove('is-short');}}
    function go(n){i=(n+slides.length)%slides.length;track.style.transform='translateX(-'+(i*100)+'%)';fit();[...dots.children].forEach((d,k)=>d.setAttribute('aria-selected',String(k===i)));slides.forEach((s,k)=>{const off=k!==i;s.setAttribute('aria-hidden',String(off));s.inert=off;s.querySelectorAll('a,button,input,select,textarea').forEach(f=>{if(off)f.setAttribute('tabindex','-1');else f.removeAttribute('tabindex');});});}
    function restart(){clearInterval(timer);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)timer=setInterval(()=>go(i+1),6000);}
    car.querySelector('.vx-prev').addEventListener('click',()=>{go(i-1);restart();});
    car.querySelector('.vx-next').addEventListener('click',()=>{go(i+1);restart();});
    let x0=null;car.addEventListener('touchstart',e=>{x0=e.touches[0].clientX;},{passive:true});
    car.addEventListener('touchend',e=>{if(x0===null)return;const dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>40){go(i+(dx<0?1:-1));restart();}x0=null;});
    car.addEventListener('mouseenter',()=>clearInterval(timer));car.addEventListener('mouseleave',restart);
    if(window.ResizeObserver){const ro=new ResizeObserver(fit);slides.forEach(s=>ro.observe(s));}addEventListener('resize',fit);slides.forEach(s=>s.querySelectorAll('img').forEach(m=>m.addEventListener('load',fit)));
    go(0);restart();
  }

  /* Pencarian produk & katalog */
  const form=document.getElementById('vx-search');
  if(form){
    const input=document.getElementById('vx-search-input');const box=document.getElementById('vx-search-results');
    const index=[];
    document.querySelectorAll('.lu-card, .display-card, .vx-fav-card').forEach(card=>{
      const t=card.querySelector('h3');if(!t)return;
      const section=card.closest('section');const sh=section&&section.querySelector('h2');
      index.push({title:t.textContent.trim(),where:sh?sh.textContent.trim():'',el:card});
    });
    const norm=s=>s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
    function render(q){
      box.innerHTML='';if(!q){box.hidden=true;return;}
      const words=norm(q).split(/\s+/).filter(Boolean);
      const hits=index.filter(it=>{const s=norm(it.title+' '+it.where);return words.every(w=>s.includes(w));}).slice(0,8);
      if(!hits.length){const a=document.createElement('a');a.href=WA+'?text='+encodeURIComponent('Halo Voltix, apakah bisa cetak: '+q+'?');a.target='_blank';a.rel='noopener noreferrer';a.innerHTML='<b>Tidak ketemu “'+q.replace(/[<>&]/g,'')+'”</b><span>Tanya admin via WhatsApp ↗</span>';box.appendChild(a);}
      hits.forEach(it=>{const b=document.createElement('button');b.type='button';b.innerHTML='<b></b><span></span>';b.querySelector('b').textContent=it.title;b.querySelector('span').textContent=it.where;b.addEventListener('click',()=>jump(it.el));box.appendChild(b);});
      {const a=document.createElement('a');a.href='/template?q='+encodeURIComponent(q);a.innerHTML='<b></b><span>Lihat semua template banner ↗</span>';a.querySelector('b').textContent='Cari “'+q+'” di semua template';box.appendChild(a);}
      box.hidden=false;
    }
    function jump(el){box.hidden=true;if(el.classList.contains('lu-card')){el.click();return;}if(window.luGaleri)window.luGaleri(el);el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.remove('vx-flash');void el.offsetWidth;el.classList.add('vx-flash');}
    input.addEventListener('input',()=>render(input.value.trim()));
    input.addEventListener('focus',()=>render(input.value.trim()));
    form.addEventListener('submit',e=>{e.preventDefault();const first=box.querySelector('button,a');if(first)first.click();});
    document.addEventListener('click',e=>{if(!form.contains(e.target))box.hidden=true;});
    input.addEventListener('keydown',e=>{if(e.key==='Escape'){box.hidden=true;input.blur();}});
  }

  /* Info promo via WhatsApp */
  const sub=document.getElementById('vx-sub-form');
  if(sub)sub.addEventListener('submit',e=>{e.preventDefault();const n=document.getElementById('vx-sub-name').value.trim();const t='Halo Voltix Printing'+(n?', saya '+n:'')+'. Saya mau dapat info promo dan desain terbaru.';window.open(WA+'?text='+encodeURIComponent(t),'_blank','noopener');});

  /* Widget chat */
  const btn=document.querySelector('.vx-chat-btn');const card=document.getElementById('vx-chat-card');
  if(btn&&card){
    const set=open=>{card.hidden=!open;btn.setAttribute('aria-expanded',String(open));};
    btn.addEventListener('click',()=>set(card.hidden));
    card.querySelector('.vx-chat-x').addEventListener('click',()=>set(false));
  }

  /* Tutup menu kategori setelah klik */
  const cat=document.querySelector('.vx-cat');
  if(cat){cat.addEventListener('click',e=>{if(e.target.closest('a'))cat.open=false;});document.addEventListener('click',e=>{if(!cat.contains(e.target))cat.open=false;});}
})();
