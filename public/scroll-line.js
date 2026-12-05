/* Voltix — garis biru yang mengikuti scroll.
   Jalur berjalan di sisi kiri, lalu di setiap pergantian section berbelok
   melengkung ke sisi seberang. Bagian biru terisi sampai ~tengah layar,
   dengan titik berdenyut di ujungnya. Hanya hiasan: aria-hidden, tanpa klik. */
(function(){
  var NS='http://www.w3.org/2000/svg';
  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var svg,trk,ink,halo,tip,table=[],total=0,cur=0,target=0,raf=0,buildT=0;

  function el(n,a){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);return e}

  function make(){
    svg=el('svg',{id:'vx-line','aria-hidden':'true',focusable:'false'});
    trk=el('path',{'class':'trk'});ink=el('path',{'class':'ink'});
    halo=el('circle',{'class':'halo',r:13});tip=el('circle',{'class':'tip',r:6});
    svg.appendChild(trk);svg.appendChild(ink);svg.appendChild(halo);svg.appendChild(tip);
    document.body.appendChild(svg);
  }

  function sections(){
    return Array.prototype.filter.call(document.querySelectorAll('main>section'),function(s){
      return !s.hidden&&s.offsetHeight>40;
    });
  }

  function build(){
    var docW=document.documentElement.clientWidth;
    var docH=Math.max(document.body.scrollHeight,document.documentElement.scrollHeight);
    var wrap=document.querySelector('.vx-wrap')||document.querySelector('main');
    var r=wrap.getBoundingClientRect();
    var pad=parseFloat(getComputedStyle(wrap).paddingLeft)||0;
    var cL=r.left+pad,cR=r.right-(parseFloat(getComputedStyle(wrap).paddingRight)||0);
    var narrow=docW<760;
    // garis di celah samping konten
    var xL=Math.max(narrow?7:12,cL-(narrow?14:36)),xR=Math.min(docW-(narrow?7:12),cR+(narrow?14:36));
    var secs=sections();
    if(!secs.length){svg.style.display='none';return}
    svg.style.display='';
    var y0=secs[0].getBoundingClientRect().top+scrollY+20;
    var footer=document.querySelector('.vx-footer');
    var yEnd=(footer?footer.getBoundingClientRect().top+scrollY:docH)-30;
    var curve=narrow?70:110,side=0,x=xL,d='M '+x+' '+y0;
    for(var i=1;i<secs.length;i++){
      var yt=secs[i].getBoundingClientRect().top+scrollY+12;
      if(yt-curve<=y0+40||yt+curve>=yEnd)continue;
      side=1-side;var nx=side?xR:xL;
      d+=' L '+x+' '+yt+' C '+x+' '+(yt+curve*.72)+', '+nx+' '+(yt+curve*.28)+', '+nx+' '+(yt+curve);
      x=nx;y0=yt+curve;
    }
    d+=' L '+x+' '+yEnd;
    svg.setAttribute('viewBox','0 0 '+docW+' '+docH);
    svg.style.width=docW+'px';svg.style.height=docH+'px';
    trk.setAttribute('d',d);ink.setAttribute('d',d);
    total=ink.getTotalLength();
    ink.style.strokeDasharray=total;
    // tabel panjang -> posisi untuk mencari titik pada ketinggian tertentu
    table=[];var n=Math.max(200,Math.round(total/25));
    for(var j=0;j<=n;j++){var L=total*j/n,p=ink.getPointAtLength(L);table.push([L,p.x,p.y])}
    update(true);
  }

  function lenAtY(y){
    if(!table.length)return 0;
    if(y<=table[0][2])return 0;
    for(var i=1;i<table.length;i++){
      if(table[i][2]>=y){var a=table[i-1],b=table[i],t=(y-a[2])/((b[2]-a[2])||1);return a[0]+(b[0]-a[0])*t}
    }
    return total;
  }

  function draw(L){
    ink.style.strokeDashoffset=Math.max(0,total-L);
    var p=ink.getPointAtLength(Math.max(0,Math.min(total,L)));
    tip.setAttribute('cx',p.x);tip.setAttribute('cy',p.y);
    halo.setAttribute('cx',p.x);halo.setAttribute('cy',p.y);
  }

  function update(now){
    target=lenAtY(scrollY+innerHeight*.54);
    if(now||reduce){cur=target;draw(cur);return}
    if(!raf)raf=requestAnimationFrame(step);
  }
  function step(){
    raf=0;cur+=(target-cur)*.18;
    if(Math.abs(target-cur)<.5)cur=target;
    draw(cur);
    if(cur!==target)raf=requestAnimationFrame(step);
  }

  function schedule(){clearTimeout(buildT);buildT=setTimeout(build,150)}

  function init(){
    make();build();
    addEventListener('scroll',function(){update(false)},{passive:true});
    addEventListener('resize',schedule);
    addEventListener('load',schedule);
    if('ResizeObserver' in window){
      var lastH=0;new ResizeObserver(function(){
        var h=document.documentElement.scrollHeight;if(Math.abs(h-lastH)>4){lastH=h;schedule()}
      }).observe(document.body);
    }
    setTimeout(schedule,1200);setTimeout(schedule,3000);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
