/* Voltix — efek halus: header menyusut saat scroll + elemen muncul lembut */
(function(){
  var header=document.querySelector('header.vx-header');
  if(header){
    var ticking=false;
    var onScroll=function(){
      if(ticking)return;ticking=true;
      requestAnimationFrame(function(){header.classList.toggle('is-scrolled',window.scrollY>24);ticking=false});
    };
    window.addEventListener('scroll',onScroll,{passive:true});onScroll();
  }
  if(!('IntersectionObserver' in window))return;
  if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var sel=['.section-heading','.vx-head','.vx-fav-card','.vx-pick-card','.vx-cat-card','.product',
    '.testimonial-card','.vx-price-card','.vx-shopee-card','.vx-show-card','.vs-layout','.vx-subscribe',
    '.review-trust-item','.faq details','.display-intro'].join(',');
  var io=new IntersectionObserver(function(entries){
    entries.forEach(function(e){if(e.isIntersecting){e.target.classList.add('g-in');io.unobserve(e.target)}});
  },{rootMargin:'0px 0px -8% 0px',threshold:.08});
  var seen=new WeakSet();
  function scan(){
    document.querySelectorAll(sel).forEach(function(el){
      if(seen.has(el))return;seen.add(el);
      var r=el.getBoundingClientRect();
      if(r.top<window.innerHeight&&r.bottom>0)return; // yang sudah terlihat tidak dianimasikan
      var sib=el.parentElement?Array.prototype.indexOf.call(el.parentElement.children,el):0;
      el.style.setProperty('--g-d',Math.min(sib%6,5)*70+'ms');
      el.classList.add('g-reveal');io.observe(el);
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',scan);else scan();
  // konten yang dibuat app.js belakangan
  setTimeout(scan,800);setTimeout(scan,2500);
})();
