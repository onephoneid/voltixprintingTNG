/* Voltix — garis biru yang mengikuti scroll (v2, ringan).
   - Jalur dipecah per section: tiap potong punya SVG kecil sendiri, jadi saat
     scroll hanya satu potong (seukuran satu section) yang digambar ulang.
   - Garis putus-putus latar digambar sekali saja.
   - Titik ujung adalah <div> yang digeser dengan transform (diproses GPU),
     denyutnya juga transform/opacity, bukan animasi di dalam SVG.
   - Posisi dihitung dari tabel sendiri, tanpa getPointAtLength saat scroll.
   Hanya hiasan: aria-hidden, tanpa klik. */
(function(){
  var NS='http://www.w3.org/2000/svg';
  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var box,trackSvg,tip,segs=[],curY=-1,tgtY=0,raf=0,buildT=0,lastW=0,lastH=0;

  function sv(n,a){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);return e}

  function sections(){
    return Array.prototype.filter.call(document.querySelectorAll('main>section'),function(s){return !s.hidden&&s.offsetHeight>40});
  }

  // titik-titik sepanjang potongan: garis lurus lalu kurva
  function sample(x,ys,yt,nx,c){
    var pts=[[x,ys]];
    if(c){
      pts.push([x,yt]);
      for(var i=1;i<=24;i++){
        var t=i/24,u=1-t,b0=u*u*u,b1=3*u*u*t,b2=3*u*t*t,b3=t*t*t;
        pts.push([b0*x+b1*x+b2*nx+b3*nx, b0*yt+b1*(yt+c*.72)+b2*(yt+c*.28)+b3*(yt+c)]);
      }
    }else pts.push([x,yt]);
    var tab=[[0,pts[0][0],pts[0][1]]],L=0;
    for(var j=1;j<pts.length;j++){
      var dx=pts[j][0]-pts[j-1][0],dy=pts[j][1]-pts[j-1][1];L+=Math.sqrt(dx*dx+dy*dy);
      tab.push([L,pts[j][0],pts[j][1]]);
    }
    return tab;
  }

  function build(){
    var de=document.documentElement,docW=de.clientWidth;
    var docH=Math.max(document.body.scrollHeight,de.scrollHeight);
    lastW=docW;lastH=docH;
    var wrap=document.querySelector('main .vx-wrap')||document.querySelector('.vx-wrap')||document.querySelector('main');
    var r=wrap.getBoundingClientRect(),cs=getComputedStyle(wrap);
    var cL=r.left+(parseFloat(cs.paddingLeft)||0),cR=r.right-(parseFloat(cs.paddingRight)||0);
    var narrow=docW<760;
    var xL=narrow?8.5:Math.round(Math.max(12,cL-36))+.5,xR=Math.round(Math.min(docW-(narrow?7:12),cR+(narrow?14:36)))+.5;
    var list=sections();
    if(box)box.remove();
    segs=[];curY=-1;
    if(!list.length)return;
    var y=Math.round(list[0].getBoundingClientRect().top+scrollY+20);
    var ft=document.querySelector('.vx-footer');
    var yEnd=Math.round((ft?ft.getBoundingClientRect().top+scrollY:docH)-30);
    var c=narrow?70:110,x=xL,side=0,turns=[];
    // di HP: rel lurus di kiri saja (tanpa belokan) supaya tidak menabrak judul
    for(var i=narrow?list.length:1;i<list.length;i++){
      var yt=Math.round(list[i].getBoundingClientRect().top+scrollY+12);
      if(yt-c<=y+40||yt+c>=yEnd)continue;
      side=1-side;var nx=side?xR:xL;turns.push([x,y,yt,nx]);x=nx;y=yt+c;
    }
    turns.push([x,y,yEnd,null]);

    box=document.createElement('div');box.id='vx-line';box.setAttribute('aria-hidden','true');
    box.style.width=docW+'px';box.style.height=docH+'px';
    trackSvg=sv('svg',{'class':'vx-line-trk',width:docW,height:docH,viewBox:'0 0 '+docW+' '+docH});
    var dAll='';
    // tiap belokan dipecah: potongan lurus (SVG ramping) + potongan lengkung (SVG pendek)
    function piece(d,minX,top,w,h,tab){
      var s=sv('svg',{'class':'vx-line-seg',width:w,height:h,viewBox:minX+' '+top+' '+w+' '+h});
      s.style.transform='translate3d('+minX+'px,'+top+'px,0)';
      var p=sv('path',{d:d,pathLength:1000});
      p.style.strokeDasharray='1000';p.style.strokeDashoffset='1000';
      s.appendChild(p);
      segs.push({el:p,svg:s,tab:tab,len:tab[tab.length-1][0],y0:tab[0][2],y1:tab[tab.length-1][2],f:-1});
    }
    turns.forEach(function(t){
      var x0=t[0],ys=t[1],yt=t[2],nx=t[3];
      dAll+='M '+x0+' '+ys+' L '+x0+' '+yt+' ';
      if(yt>ys)piece('M '+x0+' '+ys+' L '+x0+' '+yt,x0-4,ys-4,8,yt-ys+8,sample(x0,ys,yt,null,0));
      if(nx!=null){
        var dc='M '+x0+' '+yt+' C '+x0+' '+(yt+c*.72)+', '+nx+' '+(yt+c*.28)+', '+nx+' '+(yt+c);
        dAll+=dc+' ';
        var minX=Math.min(x0,nx)-4,w=Math.abs(nx-x0)+8;
        var tab=sample(x0,yt,yt,nx,c);tab.shift();tab[0][0]=0;
        piece(dc,minX,yt-4,w,c+8,tab);
      }
    });
    trackSvg.appendChild(sv('path',{d:dAll}));
    box.appendChild(trackSvg);
    segs.forEach(function(sg){box.appendChild(sg.svg)});
    tip=document.createElement('span');tip.className='vx-line-tip';
    box.appendChild(tip);
    document.body.appendChild(box);
    tgtY=scrollY+innerHeight*.54;curY=tgtY;draw(curY);
  }

  function pointAt(sg,y){
    var tb=sg.tab,lo=0,hi=tb.length-1;
    if(y<=tb[0][2])return tb[0];
    if(y>=tb[hi][2])return tb[hi];
    while(hi-lo>1){var m=(lo+hi)>>1;if(tb[m][2]<y)lo=m;else hi=m}
    var a=tb[lo],b=tb[hi],t=(y-a[2])/((b[2]-a[2])||1);
    return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,y];
  }

  function setF(sg,f){
    if(Math.abs(sg.f-f)<.0005)return;
    sg.f=f;sg.el.style.strokeDashoffset=(1000*(1-f)).toFixed(1);
  }

  function draw(y){
    if(!segs.length)return;
    var tx=segs[0].tab[0][1],ty=segs[0].y0;
    for(var i=0;i<segs.length;i++){
      var sg=segs[i];
      if(y>=sg.y1){setF(sg,1);var e=sg.tab[sg.tab.length-1];tx=e[1];ty=e[2]}
      else if(y<=sg.y0){setF(sg,0)}
      else{var p=pointAt(sg,y);setF(sg,p[0]/sg.len);tx=p[1];ty=p[2]}
    }
    tip.style.transform='translate3d('+tx.toFixed(1)+'px,'+ty.toFixed(1)+'px,0)';
  }

  function onScroll(){
    tgtY=scrollY+innerHeight*.54;
    if(reduce){curY=tgtY;draw(curY);return}
    if(!raf)raf=requestAnimationFrame(step);
  }
  function step(){
    raf=0;
    var d=tgtY-curY;
    curY=Math.abs(d)<.6?tgtY:curY+d*.3;
    draw(curY);
    if(curY!==tgtY)raf=requestAnimationFrame(step);
  }

  function schedule(){clearTimeout(buildT);buildT=setTimeout(function(){
    var de=document.documentElement;
    if(de.clientWidth===lastW&&Math.abs(Math.max(document.body.scrollHeight,de.scrollHeight)-lastH)<8)return;
    build();
  },250)}

  function init(){
    build();
    addEventListener('scroll',onScroll,{passive:true});
    addEventListener('resize',schedule,{passive:true});
    addEventListener('load',schedule);
    if('ResizeObserver' in window)new ResizeObserver(schedule).observe(document.body);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
