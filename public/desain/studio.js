'use strict';
/* Studio Desain Voltix: customer memilih desain, mengubah teks/foto/warna,
   lalu hasilnya diunggah (/api/design) dan dibawa ke form pesanan di beranda. */
(function(){
  var F=window.fabric,VXT=window.VXT;
  if(!F||!VXT){document.getElementById('tgrid').innerHTML='<p class="loading">Studio desain gagal dimuat. Muat ulang halaman.</p>';return;}
  var $=function(s,r){return (r||document).querySelector(s)};
  var $$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
  var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var debounce=function(fn,ms){var t;return function(){var a=arguments;clearTimeout(t);t=setTimeout(function(){fn.apply(null,a)},ms)}};
  $('#yr').textContent=new Date().getFullYear();

  var DRAFT='vx-studio-draft-v1',THUMB='vx-design-thumb';
  var PROPS=['vxBg','vxPhoto','vxId','vxFor','vxKey','vxSize','selectable','evented'];
  var FONTS=[['Poppins','Poppins'],['Montserrat','Montserrat'],['Bebas Neue','Bebas Neue'],['Oswald','Oswald'],['Luckiest Guy','Luckiest Guy'],['Fredoka','Fredoka'],['Pacifico','Pacifico'],['Great Vibes','Great Vibes'],['Dancing Script','Dancing Script'],['Playfair Display','Playfair Display'],['Caveat','Caveat'],['Bricolage Grotesque','Bricolage Grotesque'],['Arial','Arial'],['Georgia','Georgia']];
  var PALETTE=['#ffffff','#0d1a30','#5b6880','#1668e8','#5ca8ff','#16a34a','#7fbf5d','#f5b700','#ff8a00','#d7261e','#ff4f8b','#b39cff','#8a1c5a','#d4af37','#3b2418','#f6ecd2'];
  var GRADS=[['#ffe3ef','#e3efff'],['#0b1442','#3a1c71'],['#1668e8','#0b3a94'],['#fff6ee','#f6c9cf'],['#0d1f45','#173a7a'],['#ffd166','#ff7eb6'],['#bfe6ff','#f2fbff'],['#16a34a','#0b5d2a'],['#4a2c1d','#2b1810'],['#121212','#3a3a3a']];

  // Muat semua huruf dulu supaya ukuran teks di kanvas tepat.
  var fontsReady=(function(){
    if(!document.fonts||!document.fonts.load)return Promise.resolve();
    var list=['400 40px Poppins','600 40px Poppins','800 40px Poppins','400 40px "Bebas Neue"','400 40px "Luckiest Guy"','400 40px Pacifico','400 40px "Great Vibes"','700 40px "Playfair Display"','900 40px "Playfair Display"','500 40px Fredoka','700 40px Fredoka','500 40px Montserrat','800 40px Montserrat','700 40px Caveat','500 40px Oswald','700 40px Oswald','700 40px "Dancing Script"','800 40px "Bricolage Grotesque"'];
    return Promise.race([Promise.all(list.map(function(f){return document.fonts.load(f).catch(function(){})})),new Promise(function(r){setTimeout(r,5000)})]);
  })().then(function(){if(F.cache&&F.cache.clearFontCache)F.cache.clearFontCache();});
  // Huruf yang baru selesai dimuat belakangan: ukur ulang semua teks supaya posisi rata tengah tetap tepat.
  if(document.fonts&&document.fonts.addEventListener)document.fonts.addEventListener('loadingdone',function(){
    if(F.cache&&F.cache.clearFontCache)F.cache.clearFontCache();
    if(canvas){canvas.getObjects().forEach(function(o){if(o.initDimensions&&o.type==='textbox'){o.initDimensions();o.setCoords();}});canvas.requestRenderAll();}
  });

  // Gaya kontrol objek
  var ctrl={cornerColor:'#1668e8',cornerStrokeColor:'#fff',borderColor:'#1668e8',cornerStyle:'circle',transparentCorners:false,cornerSize:13,touchCornerSize:34,padding:4,borderScaleFactor:1.5};
  if(F.InteractiveFabricObject&&F.InteractiveFabricObject.ownDefaults)Object.assign(F.InteractiveFabricObject.ownDefaults,ctrl);

  var productBy=function(n){return VXT.PRODUCTS.find(function(p){return p.name===n})};
  var state=null; // {product, formatId, W, H, name, transparent}
  var canvas=null,panelMode='auto';

  /* ---------- Halaman pilih desain ---------- */
  var params=new URLSearchParams(location.search);
  var cat=productBy(params.get('produk'))?params.get('produk'):'all';
  function renderCats(){
    var html='<button type="button" data-c="all" aria-pressed="'+(cat==='all')+'">Semua</button>'+VXT.PRODUCTS.map(function(p){return '<button type="button" data-c="'+esc(p.name)+'" aria-pressed="'+(cat===p.name)+'">'+esc(p.short)+'</button>'}).join('');
    $('#cats').innerHTML=html;
  }
  $('#cats').addEventListener('click',function(e){var b=e.target.closest('[data-c]');if(!b)return;cat=b.dataset.c;renderCats();fontsReady.then(renderGrid);renderCatalog();});

  var thumbs={};
  function buildTemplate(t,fid){
    var d=VXT.dims(fid),k=VXT.kit(d.W,d.H);t.build(k);
    k.out.forEach(function(o,i){if(o.vxBg)return;o.vxKey='k'+i;if(o.type==='textbox'&&!o.vxFor)o.vxSize=o.fontSize;});
    return {objs:k.out,W:d.W,H:d.H};
  }
  function thumbOf(t){
    if(thumbs[t.id])return thumbs[t.id];
    var b=buildTemplate(t,t.formats[0]),el=document.createElement('canvas'),z=320/Math.max(b.W,b.H);
    var sc=new F.StaticCanvas(el,{width:Math.round(b.W*z),height:Math.round(b.H*z),enableRetinaScaling:false,renderOnAddRemove:false});
    sc.setZoom(z);b.objs.forEach(function(o){sc.add(o)});sc.renderAll();
    var url=sc.toDataURL({format:'png'});sc.dispose();return thumbs[t.id]=url;
  }
  function renderGrid(){
    var list=VXT.TEMPLATES.filter(function(t){return cat==='all'||t.product===cat});
    var blanks=(cat==='all'?[]:[productBy(cat)]);
    var html=list.map(function(t){var f=VXT.FORMATS[t.formats[0]];
      return '<article class="tcard"><button class="thumb" type="button" data-t="'+t.id+'" aria-label="Edit desain '+esc(t.name)+'"><img src="'+thumbOf(t)+'" alt=""><span class="tag">'+esc(productBy(t.product).short)+'</span></button>'+
        '<div class="info"><h3>'+esc(t.name)+'</h3><small>'+esc(t.product)+' · '+esc(f.label)+'</small></div><button class="pill blue" type="button" data-t="'+t.id+'">Pakai &amp; edit ↗</button></article>';
    }).join('')+blanks.map(function(p){
      return '<article class="tcard"><button class="thumb" type="button" data-blank="'+esc(p.name)+'" aria-label="Mulai dari kanvas kosong"><span class="blank-thumb">+</span></button><div class="info"><h3>Kanvas kosong</h3><small>'+esc(p.name)+' · mulai dari nol</small></div><button class="pill soft" type="button" data-blank="'+esc(p.name)+'">Mulai dari nol</button></article>';
    }).join('');
    $('#tgrid').innerHTML=html||'<p class="muted">Belum ada desain untuk produk ini.</p>';
  }
  $('#tgrid').addEventListener('click',function(e){
    var b=e.target.closest('[data-t],[data-blank]');if(!b)return;
    if(b.dataset.t){var t=VXT.TEMPLATES.find(function(x){return x.id===b.dataset.t});startTemplate(t,t.formats[0]);}
    else startBlank(b.dataset.blank);
  });

  // Template katalog (gambar jadi) dipakai sebagai latar.
  var catalog=[];
  var okImg=function(u){u=String(u||'');
    if(/^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/uploads\/[\w.\-]+$/i.test(u))return u;
    if(/^\/api\/media\?p=uploads%2F[\w.\-]+$/i.test(u))return u;
    if(/^\/?uploads\/[\w.\-]+$/i.test(u))return '/'+u.replace(/^\//,'');
    if(/^\/assets\/[\w.\-\/]+$/i.test(u))return u;
    return ''};
  var CATP={'wisuda':'Banner Wisuda','ulang-tahun':'Banner Ulang Tahun'};
  function getJSON(u){return fetch(u,{cache:'no-store'}).then(function(r){return r.ok&&/json/.test(r.headers.get('content-type')||'')?r.json():null}).catch(function(){return null})}
  Promise.all([getJSON('/api/content'),getJSON('/templates.json')]).then(function(r){
    var seen={};
    catalog=[].concat(r[0]&&r[0].templates||[],r[1]&&r[1].templates||[]).filter(function(t){return t&&t.active!==false&&CATP[t.category]&&okImg(t.image)}).map(function(t){return {image:okImg(t.image),title:String(t.title||'').slice(0,80),code:String(t.code||'').slice(0,24),product:CATP[t.category],w:+t.w||0,h:+t.h||0}}).filter(function(t){var k=t.image;if(seen[k])return false;seen[k]=1;return true});
    renderCatalog();
  });
  function renderCatalog(){
    var list=catalog.filter(function(t){return cat==='all'||t.product===cat}).slice(0,cat==='all'?12:60);
    $('#cat-sec').hidden=!list.length;
    $('#cgrid').innerHTML=list.map(function(t,i){return '<article class="tcard"><button class="thumb" type="button" data-cg="'+catalog.indexOf(t)+'" aria-label="Edit '+esc(t.title)+'"><img src="'+esc(t.image)+'" alt="" loading="lazy"><span class="tag">'+(t.code?esc(t.code):'Katalog')+'</span></button><div class="info"><h3>'+esc(t.title)+'</h3><small>'+esc(t.product)+'</small></div><button class="pill soft" type="button" data-cg="'+catalog.indexOf(t)+'">Edit di atas template</button></article>'}).join('');
  }
  $('#cgrid').addEventListener('click',function(e){var b=e.target.closest('[data-cg]');if(b)startCatalog(catalog[+b.dataset.cg]);});

  /* ---------- Draft ---------- */
  function readDraft(){try{var d=JSON.parse(localStorage.getItem(DRAFT)||'null');return d&&d.v===1&&d.json&&d.state?d:null}catch(e){return null}}
  function showResume(){
    var d=readDraft();$('#resume').hidden=!d;if(!d)return;
    $('#resume-img').src=d.thumb||'';$('#resume-info').textContent=d.state.name+' · '+d.state.product+' · disimpan '+new Date(d.at).toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  }
  $('#resume-go').addEventListener('click',function(){var d=readDraft();if(d)openDraft(d)});
  $('#resume-drop').addEventListener('click',function(){try{localStorage.removeItem(DRAFT)}catch(e){}showResume()});
  var draftWarned=false;
  var saveDraft=debounce(function(){
    if(!canvas||!state)return;
    var json=JSON.stringify(canvas.toObject(PROPS));
    var thumb='';try{thumb=snapshot(200,'jpeg',.7)}catch(e){}
    try{localStorage.setItem(DRAFT,JSON.stringify({v:1,at:Date.now(),state:state,json:json,thumb:thumb}));}
    catch(e){try{localStorage.setItem(DRAFT,JSON.stringify({v:1,at:Date.now(),state:state,json:json}))}catch(e2){if(!draftWarned){draftWarned=true;hint('Draft tidak bisa disimpan di browser (foto terlalu besar). Selesaikan desain sebelum menutup halaman.',6000)}}}
  },800);

  /* ---------- Editor ---------- */
  function ensureCanvas(){
    if(canvas)return canvas;
    canvas=new F.Canvas('c',{preserveObjectStacking:true,selection:true,stopContextMenu:true});
    canvas.on('selection:created',function(){panelMode='auto';renderPanel()});
    canvas.on('selection:updated',function(){panelMode='auto';renderPanel()});
    canvas.on('selection:cleared',function(){if(panelMode==='auto')renderPanel()});
    ['object:moving','object:scaling','object:rotating'].forEach(function(ev){canvas.on(ev,function(e){syncLabels(e.target)})});
    canvas.on('object:modified',function(e){syncLabels(e.target);snapSoon();});
    canvas.on('text:changed',function(e){snapSoon();var ta=$('#p-text');if(ta&&document.activeElement!==ta)ta.value=e.target.text;});
    canvas.on('mouse:dblclick',function(e){if(e.target&&isPhoto(e.target))pickPhoto();});
    if(window.ResizeObserver)new ResizeObserver(function(){fit()}).observe($('#stage'));
    window.addEventListener('resize',fit);
    return canvas;
  }
  function fit(){
    if(!canvas||!state||$('#editor').hidden)return;
    var st=$('#stage'),cs=getComputedStyle(st),aw=st.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),ah=st.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom)-28;
    var z=Math.max(.05,Math.min(aw/state.W,ah/state.H));
    canvas.setDimensions({width:Math.floor(state.W*z),height:Math.floor(state.H*z)});canvas.setZoom(z);canvas.requestRenderAll();
  }
  var pushed=false;
  function openEditor(){
    $('#editor').hidden=false;document.body.classList.add('editing');
    if(!pushed){history.pushState({vxEditor:1},'',location.pathname+location.search+'#edit');pushed=true;}
    $('#ed-name').textContent=state.name;
    $('#ed-size').textContent=state.product+' · '+VXT.FORMATS[state.formatId].label;
    $('#cwrap').classList.toggle('transparent',!!VXT.FORMATS[state.formatId].transparent);
    ensureCanvas();fit();setTimeout(fit,60);
    panelMode='auto';renderPanel();
    hint(isTouch()?'Ketuk tulisan atau foto untuk mengubahnya':'Klik tulisan atau foto untuk mengubahnya. Klik dua kali untuk mengetik langsung.',5000);
  }
  function closeEditor(){
    $('#editor').hidden=true;document.body.classList.remove('editing');
    if(canvas)canvas.discardActiveObject();
    showResume();
  }
  window.addEventListener('popstate',function(){if(!$('#editor').hidden){pushed=false;closeEditor();}});
  $('#back').addEventListener('click',function(){if(pushed)history.back();else closeEditor();});
  var isTouch=function(){return window.matchMedia&&matchMedia('(pointer:coarse)').matches};
  var hintT;function hint(t,ms){var h=$('#hint');h.textContent=t;h.hidden=false;clearTimeout(hintT);hintT=setTimeout(function(){h.hidden=true},ms||3500);}

  function reset(st){
    state=st;ensureCanvas();
    canvas.discardActiveObject();canvas.clear();canvas.backgroundColor='';
    hist=[];hi=-1;
  }
  function startTemplate(t,fid){
    fontsReady.then(function(){
      reset({product:t.product,formatId:fid,W:0,H:0,name:t.name,template:t.id,transparent:!!VXT.FORMATS[fid].transparent});
      var b=buildTemplate(t,fid);state.W=b.W;state.H=b.H;
      lockHist(function(){b.objs.forEach(function(o){canvas.add(o)})});
      openEditor();snap();
    });
  }
  function startBlank(product){
    var p=productBy(product),fid=p.formats[0],d=VXT.dims(fid);
    fontsReady.then(function(){
      reset({product:p.name,formatId:fid,W:d.W,H:d.H,name:'Desain baru',transparent:!!VXT.FORMATS[fid].transparent});
      var k=VXT.kit(d.W,d.H);
      if(!VXT.FORMATS[fid].transparent)k.bg('#ffffff');
      k.T('Ketik tulisanmu di sini',{x:.5,y:.5,s:.08,f:'Poppins',wt:'800',c:'#0d1a30'});
      lockHist(function(){k.out.forEach(function(o){canvas.add(o)})});
      openEditor();snap();
    });
  }
  function startCatalog(item){
    if(!item)return;
    var img=new Image();
    var go=function(){
      var a=(item.w&&item.h)?item.w/item.h:(img.naturalWidth/img.naturalHeight||1);
      var p=productBy(item.product),best=null;
      p.formats.forEach(function(fid){var f=VXT.FORMATS[fid],d=Math.abs(f.w/f.h-a);if(d<.04&&(!best||d<best.d))best={fid:fid,d:d}});
      var fid=best?best.fid:'custom';
      if(!best){var w=a>=1?Math.round(100*a):100,h=a>=1?100:Math.round(100/a);VXT.FORMATS.custom={label:w+' × '+h+' cm (ikut template)',w:w,h:h,custom:'lebar '+w+' × tinggi '+h+' cm (mengikuti template)'};}
      var d=VXT.dims(fid);
      fontsReady.then(function(){
        reset({product:p.name,formatId:fid,W:d.W,H:d.H,name:'Template '+(item.code||item.title),transparent:false,catalog:{image:item.image,title:item.title,code:item.code},custom:fid==='custom'?VXT.FORMATS.custom:null});
        F.FabricImage.fromURL(item.image,{crossOrigin:'anonymous'}).then(function(im){
          var s=Math.max(d.W/im.width,d.H/im.height);
          im.set({left:d.W/2,top:d.H/2,scaleX:s,scaleY:s,selectable:false,evented:false,vxBg:'image'});
          lockHist(function(){canvas.add(im)});
          openEditor();snap();
          hint('Tambahkan foto atau tulisan di atas template, lalu tekan Pakai desain.',6000);
        }).catch(function(){message('Gambar template gagal dimuat','Coba template lain atau muat ulang halaman.')});
      });
    };
    if(item.w&&item.h)go();else{img.onload=go;img.onerror=go;img.src=item.image;}
  }
  function openDraft(d){
    var st=d.state;if(st.formatId==='custom'&&st.custom)VXT.FORMATS.custom=st.custom;
    if(!VXT.FORMATS[st.formatId]||!productBy(st.product))return;
    fontsReady.then(function(){
      reset(st);
      lockHist(function(){return canvas.loadFromJSON(d.json)}).then(function(){afterLoad();openEditor();snap();});
    });
  }

  /* ---------- Riwayat (undo/redo) ---------- */
  var hist=[],hi=-1,locked=0;
  function lockHist(fn){locked++;var r;try{r=fn()}finally{if(!(r&&r.then))locked--;}if(r&&r.then)return r.finally(function(){locked--});return Promise.resolve(r);}
  function snap(){
    if(locked||!canvas)return;
    var j=JSON.stringify({s:{formatId:state.formatId,W:state.W,H:state.H},c:canvas.toObject(PROPS)});
    if(hist[hi]===j)return;
    hist=hist.slice(0,hi+1);hist.push(j);if(hist.length>40)hist.shift();hi=hist.length-1;
    updHist();saveDraft();
  }
  var snapSoon=debounce(snap,250);
  function updHist(){$('#undo').disabled=hi<=0;$('#redo').disabled=hi>=hist.length-1;}
  function restore(i){
    if(i<0||i>=hist.length)return;hi=i;
    var h=JSON.parse(hist[i]),sizeChanged=h.s.formatId!==state.formatId;
    lockHist(function(){canvas.discardActiveObject();return canvas.loadFromJSON(h.c)}).then(function(){
      Object.assign(state,h.s);if(sizeChanged){$('#ed-size').textContent=state.product+' · '+VXT.FORMATS[state.formatId].label;fit();}
      afterLoad();canvas.requestRenderAll();updHist();renderPanel();saveDraft();});
  }
  function afterLoad(){canvas.getObjects().forEach(function(o){if(o.vxBg||o.vxFor)o.set({selectable:false,evented:false})});canvas.requestRenderAll();}
  $('#undo').addEventListener('click',function(){restore(hi-1)});
  $('#redo').addEventListener('click',function(){restore(hi+1)});

  /* ---------- Objek ---------- */
  var isPhoto=function(o){return !!(o&&o.vxPhoto)};
  var isHolder=function(o){return isPhoto(o)&&o.type!=='image'};
  var isText=function(o){return o&&(o.type==='textbox'||o.type==='i-text'||o.type==='text')};
  var labelOf=function(o){return o&&o.vxId?canvas.getObjects().find(function(x){return x.vxFor===o.vxId}):null};
  function syncLabels(t){
    if(!t)return;var list=t.type==='activeselection'?t.getObjects():[t];
    list.forEach(function(o){var l=labelOf(o);if(!l)return;var c=o.getCenterPoint();l.set({left:c.x,top:c.y,angle:o.getTotalAngle?o.getTotalAngle():o.angle});l.setCoords();});
  }
  function fixLabelOrder(){
    canvas.getObjects().filter(function(o){return o.vxFor}).forEach(function(l){
      var ph=canvas.getObjects().find(function(o){return o.vxId===l.vxFor&&!o.vxFor});
      if(!ph){canvas.remove(l);return;}
      canvas.remove(l);canvas.insertAt(canvas.getObjects().indexOf(ph)+1,l);
    });
  }
  function bgRect(){return canvas.getObjects().find(function(o){return o.vxBg==='color'})}
  function center(o){o.set({left:state.W/2,top:state.H/2});}
  function addText(){
    var u=Math.min(state.W,state.H);
    var t=new F.Textbox('Tulisan baru',{left:state.W/2,top:state.H/2,width:state.W*.7,fontSize:u*.08,fontFamily:'Poppins',fontWeight:'800',fill:'#0d1a30',textAlign:'center',paintFirst:'stroke',strokeLineJoin:'round'});
    canvas.add(t);canvas.setActiveObject(t);canvas.requestRenderAll();
    if(!isTouch()){t.enterEditing();t.selectAll();}
    snap();renderPanel();
  }
  function heart(u){return new F.Path('M 0 -28 C -10 -48 -50 -45 -50 -15 C -50 10 -20 30 0 50 C 20 30 50 10 50 -15 C 50 -45 10 -48 0 -28 Z',{scaleX:u*.0025,scaleY:u*.0025})}
  function addShape(kind){
    var u=Math.min(state.W,state.H),c='#1668e8',o;
    if(kind==='rect')o=new F.Rect({width:u*.3,height:u*.2,fill:c});
    else if(kind==='round')o=new F.Rect({width:u*.3,height:u*.2,rx:u*.03,ry:u*.03,fill:'#f5b700'});
    else if(kind==='circle')o=new F.Circle({radius:u*.12,fill:'#ff4f8b'});
    else if(kind==='star'){var pts=[];for(var i=0;i<10;i++){var a=Math.PI*i/5-Math.PI/2,r=i%2?u*.055:u*.12;pts.push({x:Math.cos(a)*r,y:Math.sin(a)*r})}o=new F.Polygon(pts,{fill:'#f5b700',strokeLineJoin:'round'});}
    else if(kind==='heart'){o=heart(u);o.set({fill:'#ff4f8b'});}
    else if(kind==='tri')o=new F.Triangle({width:u*.24,height:u*.2,fill:'#16a34a'});
    else if(kind==='line')o=new F.Rect({width:u*.5,height:Math.max(2,u*.008),fill:'#0d1a30'});
    else if(kind==='badge'){o=new F.Rect({width:u*.42,height:u*.11,rx:u*.055,ry:u*.055,fill:'#d7261e'});}
    else if(kind==='frame'){var id='p'+Math.random().toString(36).slice(2,9);o=new F.Circle({radius:u*.16,fill:'rgba(255,255,255,.6)',stroke:'rgba(13,26,48,.35)',strokeWidth:u*.005,strokeDashArray:[u*.018,u*.012],strokeUniform:true,vxPhoto:{shape:'circle',rx:0},vxId:id});
      center(o);canvas.add(o);var l=new F.Textbox('+ Foto',{left:state.W/2,top:state.H/2,width:u*.3,fontSize:u*.05,fontFamily:'Poppins',fontWeight:'600',fill:'#41506b',textAlign:'center',selectable:false,evented:false,vxFor:id});canvas.add(l);canvas.setActiveObject(o);snap();renderPanel();return;}
    else if(kind==='frame-rect'){var id2='p'+Math.random().toString(36).slice(2,9);o=new F.Rect({width:u*.34,height:u*.42,rx:u*.02,ry:u*.02,fill:'rgba(255,255,255,.6)',stroke:'rgba(13,26,48,.35)',strokeWidth:u*.005,strokeDashArray:[u*.018,u*.012],strokeUniform:true,vxPhoto:{shape:'rect',rx:u*.02},vxId:id2});
      center(o);canvas.add(o);canvas.add(new F.Textbox('+ Foto',{left:state.W/2,top:state.H/2,width:u*.3,fontSize:u*.05,fontFamily:'Poppins',fontWeight:'600',fill:'#41506b',textAlign:'center',selectable:false,evented:false,vxFor:id2}));canvas.setActiveObject(o);snap();renderPanel();return;}
    center(o);canvas.add(o);canvas.setActiveObject(o);canvas.requestRenderAll();snap();renderPanel();
  }
  function removeActive(){
    var a=canvas.getActiveObjects();if(!a.length)return;
    a.forEach(function(o){var l=labelOf(o);canvas.remove(o);if(l)canvas.remove(l);});
    canvas.discardActiveObject();canvas.requestRenderAll();snap();renderPanel();
  }
  function duplicate(){
    var o=canvas.getActiveObject();if(!o||o.type==='activeselection')return;
    o.clone(PROPS).then(function(c){
      var off=Math.min(state.W,state.H)*.03;c.set({left:o.left+off,top:o.top+off});
      if(c.vxId)c.vxId='p'+Math.random().toString(36).slice(2,9);c.vxKey=undefined;
      canvas.add(c);
      if(isHolder(o)){var l=labelOf(o);if(l)l.clone(PROPS).then(function(lc){lc.set({vxFor:c.vxId,vxKey:undefined,left:c.left,top:c.top});canvas.add(lc);snap();});}
      canvas.setActiveObject(c);canvas.requestRenderAll();snap();renderPanel();
    });
  }
  function zorder(dir){
    var o=canvas.getActiveObject();if(!o)return;
    var objs=canvas.getObjects(),floor=objs.filter(function(x){return x.vxBg}).length;
    if(dir>0)canvas.bringObjectForward(o);else{canvas.sendObjectBackwards(o);if(canvas.getObjects().indexOf(o)<floor)canvas.moveObjectTo(o,floor);}
    fixLabelOrder();canvas.requestRenderAll();snap();
  }

  /* ---------- Foto ---------- */
  var file=$('#file');
  function pickPhoto(){file.value='';file.click();}
  function readImage(f){
    return new Promise(function(res,rej){
      if(!f||!/^image\/(png|jpeg|webp)$/.test(f.type))return rej(new Error('Pilih file foto JPG, PNG, atau WEBP.'));
      if(f.size>25*1024*1024)return rej(new Error('Ukuran foto maksimal 25 MB.'));
      var url=URL.createObjectURL(f),im=new Image();
      im.onload=function(){
        var k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');
        c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);
        var x=c.getContext('2d');x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(url);
        // PNG/WEBP tanpa bagian transparan disimpan sebagai JPG supaya ringan.
        var alpha=false;
        if(f.type!=='image/jpeg'){try{var t=document.createElement('canvas');t.width=t.height=48;var tx=t.getContext('2d');tx.drawImage(c,0,0,48,48);var d=tx.getImageData(0,0,48,48).data;for(var i=3;i<d.length;i+=4)if(d[i]<250){alpha=true;break;}}catch(e){alpha=true}}
        res(alpha?c.toDataURL('image/png'):c.toDataURL('image/jpeg',.88));
      };
      im.onerror=function(){URL.revokeObjectURL(url);rej(new Error('Foto tidak bisa dibaca. Coba foto lain.'))};
      im.src=url;
    });
  }
  function frameClip(img,shape,rx){
    var s=img.scaleX||1;
    if(shape==='circle')img.clipPath=new F.Circle({radius:Math.min(img.width,img.height)/2});
    else if(rx>0)img.clipPath=new F.Rect({width:img.width,height:img.height,rx:rx/s,ry:rx/s});
    else img.clipPath=undefined;
    img.vxPhoto={shape:shape,rx:rx||0};img.dirty=true;
  }
  file.addEventListener('change',function(){
    var f=file.files&&file.files[0];if(!f)return;
    hint('Memasang foto…',8000);
    readImage(f).then(function(url){return F.FabricImage.fromURL(url)}).then(function(img){
      var target=canvas.getActiveObject(),iw=img.width,ih=img.height;
      if(target&&isPhoto(target)&&target.type!=='activeselection'){
        lockHist(function(){placeInFrame(img,target)});
      }else{
        var u=Math.min(state.W,state.H),k=u*.5/Math.max(iw,ih);
        img.set({scaleX:k,scaleY:k,left:state.W/2,top:state.H/2});frameClip(img,'rect',0);
        canvas.add(img);
      }
      canvas.setActiveObject(img);canvas.requestRenderAll();snap();renderPanel();hint('Foto terpasang. Geser atau perbesar sesuai selera.',3000);
    }).catch(function(e){message('Foto belum terpasang',e&&e.message||'Coba foto lain.')});
  });
  // Pasang foto di bingkai (placeholder atau foto lama): dipotong pas, posisi & bentuk bingkai ikut.
  function placeInFrame(img,target,flip){
    var iw=img.getElement().naturalWidth||img.width,ih=img.getElement().naturalHeight||img.height;
    var c=target.getCenterPoint(),fw=target.width*target.scaleX,fh=target.height*target.scaleY,shape=target.vxPhoto.shape||'rect',rx=target.vxPhoto.rx||0;
    if(shape==='circle')fw=fh=Math.min(fw,fh);
    var s=Math.max(fw/iw,fh/ih),cw=fw/s,ch=fh/s;
    img.set({cropX:(iw-cw)/2,cropY:(ih-ch)/2,width:cw,height:ch,scaleX:s,scaleY:s,left:c.x,top:c.y,angle:target.angle||0,flipX:flip!=null?flip:(target.type==='image'?target.flipX:false),opacity:target.opacity,vxId:target.vxId,vxKey:target.vxKey});
    frameClip(img,shape,rx);
    var idx=canvas.getObjects().indexOf(target),l=labelOf(target);
    canvas.remove(target);if(l)canvas.remove(l);canvas.insertAt(idx,img);img.setCoords();
  }
  function setPhotoShape(img,shape){
    if(img.type!=='image'){img.vxPhoto=Object.assign({},img.vxPhoto,{shape:shape});canvas.requestRenderAll();snap();return;}
    var u=Math.min(state.W,state.H);
    if(shape==='circle'&&Math.abs(img.width-img.height)>1){var side=Math.min(img.width,img.height);img.set({cropX:img.cropX+(img.width-side)/2,cropY:img.cropY+(img.height-side)/2,width:side,height:side});}
    frameClip(img,shape,shape==='round'?u*.03:0);if(shape==='round')img.vxPhoto.shape='rect';
    img.setCoords();canvas.requestRenderAll();snap();renderPanel();
  }

  /* ---------- Latar & ukuran ---------- */
  function setBg(c){
    var r=bgRect();
    var fill=Array.isArray(c)?new F.Gradient({type:'linear',coords:{x1:0,y1:0,x2:0,y2:state.H},colorStops:[{offset:0,color:c[0]},{offset:1,color:c[1]}]}):c;
    if(c===null){if(r)canvas.remove(r);}
    else if(r)r.set('fill',fill);
    else{r=new F.Rect({left:state.W/2,top:state.H/2,width:state.W,height:state.H,fill:fill,selectable:false,evented:false,vxBg:'color'});canvas.insertAt(0,r);}
    canvas.requestRenderAll();snap();
  }
  function setFormat(fid){
    if(fid===state.formatId)return;
    snap();
    var t=state.template&&VXT.TEMPLATES.find(function(x){return x.id===state.template});
    if(t)return rebuildFormat(t,fid);
    scaleFormat(fid);
  }
  // Desain bawaan disusun ulang untuk ukuran baru; teks, warna, foto, dan latar yang sudah diubah ikut dibawa.
  function rebuildFormat(t,fid){
    canvas.discardActiveObject();
    var old=canvas.getObjects().slice(),oW=state.W,oH=state.H,byKey={};
    old.forEach(function(o){if(o.vxKey)byKey[o.vxKey]=o});
    var bg=bgRect(),b=buildTemplate(t,fid),skip={};
    var nbg=b.objs.find(function(o){return o.vxBg==='color'});
    b.objs.forEach(function(o){
      if(!o.vxKey||o.vxBg)return;
      var p=byKey[o.vxKey];
      if(!p){skip[o.vxId||o.vxKey]=1;return;} // dihapus customer
      if(isText(o)){['text','fill','fontFamily','fontWeight','fontStyle','stroke','strokeWidth','charSpacing','textAlign','shadow','opacity'].forEach(function(k){o.set(k,p[k])});
        if(p.vxSize)o.set('fontSize',o.fontSize*p.fontSize/p.vxSize);o.initDimensions();}
      else if(!isPhoto(o)){o.set({fill:p.fill,stroke:p.stroke,opacity:p.opacity});}
    });
    if(nbg&&bg)nbg.set('fill',bg.fill&&bg.fill.colorStops?new F.Gradient({type:'linear',coords:{x1:0,y1:0,x2:0,y2:b.H},colorStops:bg.fill.colorStops}):bg.fill);
    state.formatId=fid;state.W=b.W;state.H=b.H;
    lockHist(function(){
      canvas.clear();
      b.objs.forEach(function(o){
        if(o.vxBg==='color'&&!bg)return;
        if(skip[o.vxKey]||(o.vxFor&&skip[o.vxFor])||(o.vxId&&skip[o.vxId]))return;
        canvas.add(o);
      });
      b.objs.filter(isPhoto).forEach(function(ph){var p=byKey[ph.vxKey];if(p&&p.type==='image'&&canvas.getObjects().indexOf(ph)>=0){var im=new F.FabricImage(p.getElement());placeInFrame(im,ph,p.flipX);if(p.vxPhoto.shape!==ph.vxPhoto.shape||p.vxPhoto.rx!==ph.vxPhoto.rx)frameClip(im,p.vxPhoto.shape,p.vxPhoto.rx);}});
      var sx=b.W/oW,sy=b.H/oH,k=Math.min(sx,sy);
      old.filter(function(o){return !o.vxKey&&!o.vxBg&&!o.vxFor}).forEach(function(o){o.set({left:o.left*sx,top:o.top*sy,scaleX:o.scaleX*k,scaleY:o.scaleY*k});o.setCoords();canvas.add(o);var l=labelOf(o);});
      old.filter(function(o){return o.vxFor&&!o.vxKey}).forEach(function(l){var ph=canvas.getObjects().find(function(x){return x.vxId===l.vxFor});if(ph){var c=ph.getCenterPoint();l.set({left:c.x,top:c.y});canvas.add(l);}});
    });
    $('#ed-size').textContent=state.product+' · '+VXT.FORMATS[fid].label;
    fit();canvas.requestRenderAll();snap();
  }
  function scaleFormat(fid){
    var d=VXT.dims(fid),sx=d.W/state.W,sy=d.H/state.H,s=Math.min(sx,sy);
    canvas.discardActiveObject();
    canvas.getObjects().forEach(function(o){
      if(o.vxBg==='color'){o.set({left:d.W/2,top:d.H/2,width:d.W,height:d.H});if(o.fill&&o.fill.colorStops)o.set('fill',new F.Gradient({type:'linear',coords:{x1:0,y1:0,x2:0,y2:d.H},colorStops:o.fill.colorStops}));}
      else if(o.vxBg==='image'){var k=Math.max(d.W/o.width,d.H/o.height);o.set({left:d.W/2,top:d.H/2,scaleX:k,scaleY:k});}
      else o.set({left:o.left*sx,top:o.top*sy,scaleX:o.scaleX*s,scaleY:o.scaleY*s});
      o.setCoords();
    });
    state.formatId=fid;state.W=d.W;state.H=d.H;
    $('#ed-size').textContent=state.product+' · '+VXT.FORMATS[fid].label;
    fit();snap();
  }

  /* ---------- Panel properti ---------- */
  function swatches(id,cur){return '<div class="sw" data-sw="'+id+'">'+PALETTE.map(function(c){return '<button type="button" style="background:'+c+'" data-c="'+c+'" aria-label="Warna '+c+'" aria-pressed="'+(String(cur).toLowerCase()===c)+'"></button>'}).join('')+'<input type="color" value="'+(/^#[0-9a-f]{6}$/i.test(cur)?cur:'#000000')+'" aria-label="Pilih warna lain"></div>'}
  function commonActs(o){
    return '<h4>Atur</h4><label>Transparansi<input type="range" id="p-op" min="10" max="100" value="'+Math.round((o.opacity==null?1:o.opacity)*100)+'"></label>'+
      '<div class="row"><button class="pill soft" type="button" data-a="dup">Duplikat</button><button class="pill soft" type="button" data-a="up">Ke depan</button><button class="pill soft" type="button" data-a="down">Ke belakang</button></div>'+
      '<div class="row" style="margin-top:8px"><button class="pill soft" type="button" data-a="center">Ke tengah</button><button class="pill soft" type="button" data-a="del" style="color:#d7261e">Hapus</button></div>';
  }
  function renderPanel(){
    var p=$('#panel');if(!canvas||!state)return;
    var o=canvas.getActiveObject(),html='';
    $$('.ed-tools [data-tool]').forEach(function(b){b.setAttribute('aria-pressed',String(panelMode===b.dataset.tool))});
    if(panelMode==='shape'){
      var ic={rect:'<rect x="6" y="10" width="28" height="20"/>',round:'<rect x="6" y="10" width="28" height="20" rx="6"/>',circle:'<circle cx="20" cy="20" r="13"/>',star:'<path d="m20 5 4.4 9.6 10.4 1-7.8 7 2.3 10.3L20 27.6 10.7 33l2.3-10.3-7.8-7 10.4-1z"/>',heart:'<path d="M20 33S6 24.5 6 15.5A7.5 7.5 0 0 1 20 11a7.5 7.5 0 0 1 14 4.5C34 24.5 20 33 20 33Z"/>',tri:'<path d="M20 7 34 32H6z"/>',line:'<rect x="5" y="18" width="30" height="4"/>',badge:'<rect x="4" y="13" width="32" height="14" rx="7"/>',frame:'<circle cx="20" cy="20" r="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="4 3"/>','frame-rect':'<rect x="9" y="6" width="22" height="28" rx="3" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="4 3"/>'};
      var nm={rect:'Kotak',round:'Kotak tumpul',circle:'Lingkaran',star:'Bintang',heart:'Hati',tri:'Segitiga',line:'Garis',badge:'Label',frame:'Bingkai foto bulat','frame-rect':'Bingkai foto kotak'};
      html='<h4>Tambah bentuk</h4><div class="shapes">'+Object.keys(ic).map(function(k){return '<button type="button" data-shape="'+k+'" aria-label="'+nm[k]+'" title="'+nm[k]+'"><svg viewBox="0 0 40 40" fill="currentColor">'+ic[k]+'</svg></button>'}).join('')+'</div><p class="tip" style="margin-top:14px">Bingkai foto: tambahkan, lalu pilih dan tekan <b>Ganti foto</b>.</p>';
    }else if(panelMode==='bg'||!o){
      var r=bgRect(),cur=r&&typeof r.fill==='string'?r.fill:'';
      var p0=productBy(state.product),fmts=p0.formats.slice();if(state.formatId==='custom')fmts.unshift('custom');
      html='<h4>Warna latar</h4>'+swatches('bg',cur)+
        '<label>Gradasi</label><div class="sw" data-grad>'+GRADS.map(function(g,i){return '<button type="button" data-g="'+i+'" style="background:linear-gradient('+g[0]+','+g[1]+')" aria-label="Gradasi '+(i+1)+'"></button>'}).join('')+'</div>'+
        (VXT.FORMATS[state.formatId].transparent?'<div class="row" style="margin-top:10px"><button class="pill soft" type="button" data-a="nobg">Tanpa latar (transparan)</button></div>':'')+
        (state.catalog?'':'<h4>Ukuran cetak</h4><select id="p-format">'+fmts.map(function(f){return '<option value="'+f+'"'+(f===state.formatId?' selected':'')+'>'+esc(VXT.FORMATS[f].label)+'</option>'}).join('')+'</select>')+
        '<h4>Tips</h4><p class="tip">Ketuk tulisan untuk mengganti isi, huruf, dan warna. Ketuk bingkai <b>+ Foto</b> lalu <b>Ganti foto</b> untuk memasang fotomu. Kalau sudah pas, tekan <b>Pakai desain</b>.</p>';
    }else if(o.type==='activeselection'){
      html='<h4>'+o.getObjects().length+' objek dipilih</h4><div class="row"><button class="pill soft" type="button" data-a="center">Ke tengah</button><button class="pill soft" type="button" data-a="del" style="color:#d7261e">Hapus</button></div>';
    }else if(isText(o)){
      var al=o.textAlign;
      html='<h4>Tulisan</h4><label for="p-text">Isi tulisan</label><textarea id="p-text" maxlength="400">'+esc(o.text)+'</textarea>'+
        '<label for="p-font">Jenis huruf</label><select id="p-font">'+FONTS.map(function(f){return '<option value="'+esc(f[0])+'" style="font-family:\''+esc(f[0])+'\'"'+(o.fontFamily===f[0]?' selected':'')+'>'+esc(f[1])+'</option>'}).join('')+'</select>'+
        '<label>Ukuran huruf<input type="range" id="p-size" min="8" max="'+Math.round(Math.min(state.W,state.H)*.4)+'" value="'+Math.round(o.fontSize)+'"></label>'+
        '<div class="row"><div class="seg2" style="flex:1"><button type="button" data-al="left" aria-pressed="'+(al==='left')+'" aria-label="Rata kiri">⟸</button><button type="button" data-al="center" aria-pressed="'+(al==='center')+'" aria-label="Rata tengah">≡</button><button type="button" data-al="right" aria-label="Rata kanan" aria-pressed="'+(al==='right')+'">⟹</button></div>'+
        '<div class="seg2"><button type="button" data-a="bold" aria-pressed="'+(+o.fontWeight>=600||o.fontWeight==='bold')+'" aria-label="Tebal"><b>B</b></button><button type="button" data-a="italic" aria-pressed="'+(o.fontStyle==='italic')+'" aria-label="Miring"><i>I</i></button></div></div>'+
        '<label>Warna tulisan</label>'+swatches('fill',o.fill)+
        '<label>Garis tepi (outline)</label>'+swatches('stroke',o.stroke||'')+
        '<input type="range" id="p-sw" min="0" max="'+Math.round(Math.min(state.W,state.H)*.03)+'" value="'+Math.round(o.strokeWidth||0)+'" aria-label="Tebal garis tepi">'+
        '<label>Jarak huruf<input type="range" id="p-cs" min="-100" max="800" value="'+Math.round(o.charSpacing||0)+'"></label>'+
        '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="p-sh"'+(o.shadow?' checked':'')+'> Bayangan</label>'+commonActs(o);
    }else if(isPhoto(o)){
      var sh=o.vxPhoto.shape==='circle'?'circle':(o.vxPhoto.rx>0?'round':'rect');
      html='<h4>Foto</h4><button class="pill blue" type="button" data-a="photo" style="width:100%;justify-content:center">'+(isHolder(o)?'Pilih foto ↗':'Ganti foto ↗')+'</button>'+
        (isHolder(o)?'<p class="tip" style="margin-top:10px">Foto otomatis dipotong pas dengan bingkai ini. Tanpa foto, bingkai ini ikut tercetak, jadi isi atau hapus sebelum memesan.</p>':
        '<label>Bentuk foto</label><div class="seg2"><button type="button" data-ps="rect" aria-pressed="'+(sh==='rect')+'">Kotak</button><button type="button" data-ps="round" aria-pressed="'+(sh==='round')+'">Tumpul</button><button type="button" data-ps="circle" aria-pressed="'+(sh==='circle')+'">Bulat</button></div>'+
        '<div class="row" style="margin-top:10px"><button class="pill soft" type="button" data-a="flip">Balik kiri–kanan</button></div>')+commonActs(o);
    }else if(o.type==='image'){
      html='<h4>Gambar</h4>'+commonActs(o);
    }else{
      html='<h4>Bentuk</h4><label>Warna isi</label>'+swatches('fill',typeof o.fill==='string'?o.fill:'')+
        '<label>Garis tepi</label>'+swatches('stroke',o.stroke||'')+'<input type="range" id="p-sw" min="0" max="'+Math.round(Math.min(state.W,state.H)*.03)+'" value="'+Math.round(o.strokeWidth||0)+'" aria-label="Tebal garis tepi">'+commonActs(o);
    }
    p.innerHTML=html;
  }
  var P=$('#panel');
  var act=function(){return canvas&&canvas.getActiveObject()};
  var setA=function(k,v){var o=act();if(!o)return;o.set(k,v);if(o.initDimensions&&isText(o))o.initDimensions();o.setCoords();canvas.requestRenderAll();snapSoon();};
  P.addEventListener('input',function(e){
    var t=e.target,o=act();
    if(t.id==='p-text'&&o){o.set('text',t.value);o.initDimensions();o.setCoords();canvas.requestRenderAll();snapSoon();}
    else if(t.id==='p-size')setA('fontSize',+t.value);
    else if(t.id==='p-sw')setA('strokeWidth',+t.value);
    else if(t.id==='p-cs')setA('charSpacing',+t.value);
    else if(t.id==='p-op')setA('opacity',+t.value/100);
    else if(t.type==='color'){var sw=t.closest('[data-sw]');if(sw)applySw(sw.dataset.sw,t.value);}
  });
  P.addEventListener('change',function(e){
    var t=e.target,o=act();
    if(t.id==='p-font'&&o){var fam=t.value;(document.fonts?document.fonts.load('700 40px "'+fam+'"').catch(function(){}):Promise.resolve()).then(function(){if(F.cache&&F.cache.clearFontCache)F.cache.clearFontCache(fam);setA('fontFamily',fam);});}
    else if(t.id==='p-sh')setA('shadow',t.checked?new F.Shadow({color:'rgba(0,0,0,.45)',blur:Math.min(state.W,state.H)*.02,offsetX:0,offsetY:Math.min(state.W,state.H)*.008}):null);
    else if(t.id==='p-format')setFormat(t.value);
  });
  function applySw(kind,c){
    if(kind==='bg')return setBg(c);
    var o=act();if(!o)return;
    if(kind==='stroke'){if(!o.strokeWidth)o.set('strokeWidth',Math.round(Math.min(state.W,state.H)*.008));o.set('paintFirst','stroke');var r=$('#p-sw');if(r)r.value=Math.round(o.strokeWidth);}
    setA(kind,c);
    var sw=P.querySelector('[data-sw="'+kind+'"]');if(sw)$$('button',sw).forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.c===c))});
  }
  P.addEventListener('click',function(e){
    var b=e.target.closest('button');if(!b)return;var o=act();
    if(b.dataset.c&&b.parentNode.dataset.sw)return applySw(b.parentNode.dataset.sw,b.dataset.c);
    if(b.dataset.g!=null)return setBg(GRADS[+b.dataset.g]);
    if(b.dataset.shape)return addShape(b.dataset.shape);
    if(b.dataset.al){setA('textAlign',b.dataset.al);$$('[data-al]',P).forEach(function(x){x.setAttribute('aria-pressed',String(x===b))});return;}
    if(b.dataset.ps&&o)return setPhotoShape(o,b.dataset.ps);
    switch(b.dataset.a){
      case 'del':return removeActive();
      case 'dup':return duplicate();
      case 'up':return zorder(1);
      case 'down':return zorder(-1);
      case 'center':if(o){var c=o.getCenterPoint();o.set({left:o.left+state.W/2-c.x,top:o.top+state.H/2-c.y});o.setCoords();syncLabels(o);canvas.requestRenderAll();snap();}return;
      case 'photo':return pickPhoto();
      case 'flip':if(o){o.set('flipX',!o.flipX);canvas.requestRenderAll();snap();}return;
      case 'nobg':return setBg(null);
      case 'bold':if(o){var bold=+o.fontWeight>=600||o.fontWeight==='bold';setA('fontWeight',bold?'normal':'800');b.setAttribute('aria-pressed',String(!bold));}return;
      case 'italic':if(o){var it=o.fontStyle==='italic';setA('fontStyle',it?'normal':'italic');b.setAttribute('aria-pressed',String(!it));}return;
    }
  });
  $$('.ed-tools [data-tool]').forEach(function(b){b.addEventListener('click',function(){
    var t=b.dataset.tool;
    if(t==='text'){panelMode='auto';return addText();}
    if(t==='photo'){var o=act();if(!(o&&isPhoto(o)))canvas.discardActiveObject();panelMode='auto';canvas.requestRenderAll();return pickPhoto();}
    panelMode=panelMode===t?'auto':t;canvas.discardActiveObject();canvas.requestRenderAll();renderPanel();
  })});
  document.addEventListener('keydown',function(e){
    if($('#editor').hidden||!canvas)return;
    var o=canvas.getActiveObject(),tag=(e.target.tagName||'').toLowerCase();
    if(o&&o.isEditing)return;
    if(tag==='input'||tag==='textarea'||tag==='select')return;
    var mod=e.ctrlKey||e.metaKey;
    if((e.key==='Delete'||e.key==='Backspace')&&o){e.preventDefault();removeActive();}
    else if(mod&&e.key.toLowerCase()==='z'&&!e.shiftKey){e.preventDefault();restore(hi-1);}
    else if(mod&&(e.key.toLowerCase()==='y'||(e.key.toLowerCase()==='z'&&e.shiftKey))){e.preventDefault();restore(hi+1);}
    else if(mod&&e.key.toLowerCase()==='d'&&o){e.preventDefault();duplicate();}
  });

  /* ---------- Ekspor & pakai desain ---------- */
  function snapshot(longSide,format,quality){
    var z=canvas.getZoom(),cw=state.W*z,ch=state.H*z;
    return canvas.toDataURL({format:format,quality:quality,multiplier:longSide/Math.max(cw,ch),enableRetinaScaling:false});
  }
  function exportDesign(){
    canvas.discardActiveObject();canvas.requestRenderAll();
    var png=!!VXT.FORMATS[state.formatId].transparent&&!bgRect(),type=png?'image/png':'image/jpeg';
    var tries=png?[[2400],[1800],[1400]]:[[2400,.9],[2400,.8],[1800,.8]],url='';
    for(var i=0;i<tries.length;i++){url=snapshot(tries[i][0],png?'png':'jpeg',tries[i][1]);if(url.length*.75<3*1024*1024)break;}
    return {url:url,type:type,ext:png?'png':'jpg'};
  }
  var exported=null;
  $('#apply').addEventListener('click',function(){
    try{exported=exportDesign();}catch(e){return message('Desain belum bisa disimpan','Gambar dari luar website tidak bisa ikut diekspor. Hapus gambar tersebut lalu coba lagi.');}
    var empty=canvas.getObjects().filter(isHolder).length;
    $('#apply-img').src=exported.url;
    $('#apply-info').textContent=state.product+' · '+VXT.FORMATS[state.formatId].label+'. Desain dikirim bersama pesanan, lalu admin Voltix cek dan konfirmasi harga sebelum dicetak.';
    var w=$('#apply-warn');w.hidden=!empty;w.textContent=empty?'Masih ada '+empty+' bingkai foto kosong. Isi sekarang dengan Edit lagi, atau kirim fotonya lewat WhatsApp nanti.':'';
    $('#apply-status').textContent='';$('#apply-go').disabled=false;$('#apply-go').textContent='Pakai & lanjut pesan ↗';$('#apply-go').dataset.mode='upload';
    $('#apply-dlg').showModal();
  });
  $('#apply-cancel').addEventListener('click',function(){$('#apply-dlg').close()});
  function download(){if(!exported)return;var a=document.createElement('a');a.href=exported.url;a.download='Desain-Voltix-'+state.product.replace(/\s+/g,'-')+'.'+exported.ext;document.body.appendChild(a);a.click();a.remove();}
  $('#apply-dl').addEventListener('click',download);
  function orderUrl(design){
    var f=VXT.FORMATS[state.formatId],q=new URLSearchParams();
    q.set('pesan','1');q.set('produk',state.product);
    if(f.size)q.set('ukuran',f.size);else if(f.custom)q.set('ukuranCustom',f.custom);
    if(f.print)q.set('cetakDepan',f.print);
    q.set('tema',(state.catalog?'Desain sendiri di atas template '+(state.catalog.code||state.catalog.title):'Desain sendiri — '+state.name).slice(0,150));
    q.set('desain',design);
    return '/?'+q.toString();
  }
  function keepThumb(){try{sessionStorage.setItem(THUMB,snapshot(480,'jpeg',.8))}catch(e){try{sessionStorage.removeItem(THUMB)}catch(e2){}}}
  $('#apply-go').addEventListener('click',function(){
    var btn=$('#apply-go'),st=$('#apply-status');
    if(btn.dataset.mode==='local'){download();keepThumb();setTimeout(function(){location.href=orderUrl('lokal')},400);return;}
    btn.disabled=true;st.textContent='Mengunggah desain…';
    var ctl=window.AbortController?new AbortController():null;var to=setTimeout(function(){if(ctl)ctl.abort()},45000);
    fetch('/api/design',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:exported.type,data:exported.url.split(',')[1]}),signal:ctl&&ctl.signal})
      .then(function(r){return r.json().catch(function(){return {}}).then(function(j){if(!r.ok||!j.url)throw new Error(j.error||'Server sedang sibuk.');return j.url})})
      .then(function(u){clearTimeout(to);keepThumb();st.textContent='Desain tersimpan. Membuka form pesanan…';location.href=orderUrl(u);})
      .catch(function(e){clearTimeout(to);btn.disabled=false;btn.dataset.mode='local';btn.textContent='Unduh & lanjut pesan ↗';
        st.textContent='Desain belum bisa diunggah otomatis ('+(e&&e.name==='AbortError'?'koneksi terlalu lama':(e&&e.message||'gagal'))+'). Unduh file desainnya, lalu lampirkan di chat WhatsApp saat mengirim pesanan.';});
  });

  function message(title,text){
    $('#msg-title').textContent=title;$('#msg-text').textContent=text;
    $('#msg-acts').innerHTML='<button class="pill blue" type="button">Oke</button>';
    $('#msg-acts button').onclick=function(){$('#msg-dlg').close()};
    $('#msg-dlg').showModal();
  }

  /* ---------- Mulai ---------- */
  renderCats();
  fontsReady.then(function(){renderGrid();});
  showResume();
  if(location.hash==='#edit')history.replaceState(null,'',location.pathname+location.search);
  if(params.get('lanjut')==='1'){var d0=readDraft();if(d0)openDraft(d0);}
  else if(params.get('bg')){
    var bg=okImg(params.get('bg')),pn=params.get('produk');
    if(bg&&productBy(pn)&&CATP[productBy(pn).cat])startCatalog({image:bg,title:String(params.get('judul')||'Template').slice(0,80),code:String(params.get('kode')||'').slice(0,24),product:pn,w:+params.get('w')||0,h:+params.get('h')||0});
  }
})();
