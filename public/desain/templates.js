'use strict';
/* Studio Desain Voltix — format cetak & desain siap edit.
   Semua posisi relatif: x,y = pecahan lebar/tinggi kanvas (titik tengah objek),
   ukuran huruf/lingkaran memakai u = sisi terpendek kanvas.
   Menambah desain baru: salin salah satu entri TEMPLATES lalu ubah isinya. */
(function(){
  // size = pilihan "Ukuran" di form pesanan; custom = isi "Ukuran khusus" bila tidak ada di daftar.
  var FORMATS={
    'b100x100':{label:'100 × 100 cm',w:100,h:100,size:'100 × 100 cm'},
    'b150x150':{label:'150 × 150 cm',w:150,h:150,size:'150 × 150 cm'},
    'b150x100':{label:'150 × 100 cm',w:150,h:100,size:'150 × 100 cm'},
    'b200x150':{label:'200 × 150 cm',w:200,h:150,size:'200 × 150 cm'},
    'b200x100':{label:'200 × 100 cm',w:200,h:100,size:'200 × 100 cm'},
    'b300x200':{label:'300 × 200 cm',w:300,h:200,size:'300 × 200 cm'},
    'b300x100':{label:'300 × 100 cm',w:300,h:100,custom:'lebar 300 × tinggi 100 cm'},
    'b60x160':{label:'60 × 160 cm (roll banner)',w:60,h:160,size:'60 × 160 cm'},
    'a4':{label:'A4 (21 × 29,7 cm)',w:21,h:29.7,size:'A4 (21 × 29,7 cm)'},
    'a3':{label:'A3 (29,7 × 42 cm)',w:29.7,h:42,size:'A3 (29,7 × 42 cm)'},
    'a2':{label:'A2 (42 × 59,4 cm)',w:42,h:59.4,size:'A2 (42 × 59,4 cm)'},
    'inv':{label:'10 × 15 cm',w:10,h:15,custom:'10 × 15 cm'},
    'stk5':{label:'5 × 5 cm',w:5,h:5,custom:'5 × 5 cm',transparent:true},
    'stk7':{label:'7 × 7 cm',w:7,h:7,custom:'7 × 7 cm',transparent:true},
    'gk':{label:'5 × 5 cm',w:5,h:5,custom:'5 × 5 cm'},
    'kaos':{label:'Area cetak A3',w:29.7,h:42,size:'Konsultasikan ukuran',print:'A3',transparent:true},
    'card':{label:'8,5 × 5,4 cm',w:8.5,h:5.4,custom:'8,5 × 5,4 cm'}
  };
  var PRODUCTS=[
    {name:'Banner Ulang Tahun',short:'Ulang Tahun',formats:['b100x100','b150x150','b150x100','b200x150','b200x100','b300x200'],cat:'ulang-tahun'},
    {name:'Banner Wisuda',short:'Wisuda',formats:['b60x160'],cat:'wisuda'},
    {name:'Banner Usaha',short:'Usaha / UMKM',formats:['b200x100','b300x100','b150x100','b300x200']},
    {name:'Banner Acara',short:'Acara',formats:['b300x100','b200x100','b300x200']},
    {name:'Poster Custom',short:'Poster',formats:['a3','a2','a4']},
    {name:'Kartu Undangan',short:'Undangan',formats:['inv']},
    {name:'Stiker',short:'Stiker',formats:['stk5','stk7']},
    {name:'Gantungan Kunci',short:'Gantungan Kunci',formats:['gk']},
    {name:'Baju Custom',short:'Kaos',formats:['kaos']},
    {name:'Google Review Card',short:'Review Card',formats:['card']}
  ];
  // Ukuran kanvas logis: sisi terpanjang 1200.
  function dims(fid){var f=FORMATS[fid],k=1200/Math.max(f.w,f.h);return {W:Math.round(f.w*k),H:Math.round(f.h*k)};}

  var uid=function(){return 'p'+Math.random().toString(36).slice(2,9)};
  function kit(W,H){
    var F=window.fabric,u=Math.min(W,H),out=[];
    var add=function(o){out.push(o);return o};
    var shadow=function(c,b){return c?new F.Shadow({color:c,blur:u*(b||.02),offsetX:0,offsetY:u*.008}):null};
    return {
      W:W,H:H,u:u,wide:W/H>1.25,out:out,
      bg:function(c){ // warna polos atau [atas,bawah]
        var fill=Array.isArray(c)?new F.Gradient({type:'linear',coords:{x1:0,y1:0,x2:0,y2:H},colorStops:[{offset:0,color:c[0]},{offset:1,color:c[1]}]}):c;
        return add(new F.Rect({left:W/2,top:H/2,width:W,height:H,fill:fill,selectable:false,evented:false,vxBg:'color'}));
      },
      T:function(text,o){return add(new F.Textbox(text,{left:o.x*W,top:o.y*H,width:(o.w||.86)*W,fontSize:o.s*u,fontFamily:o.f||'Poppins',fontWeight:o.wt||'normal',fontStyle:o.it?'italic':'normal',fill:o.c||'#222',textAlign:o.al||'center',stroke:o.st||null,strokeWidth:o.sw?o.sw*u:0,paintFirst:'stroke',strokeLineJoin:'round',charSpacing:o.cs||0,lineHeight:o.lh||1.05,shadow:shadow(o.sh),angle:o.a||0}))},
      R:function(o){return add(new F.Rect({left:o.x*W,top:o.y*H,width:o.w*W,height:o.h*H,rx:(o.r||0)*u,ry:(o.r||0)*u,fill:o.c,stroke:o.st||null,strokeWidth:(o.sw||0)*u,angle:o.a||0,opacity:o.op==null?1:o.op,selectable:!o.lk,evented:!o.lk,shadow:shadow(o.sh)}))},
      C:function(o){return add(new F.Circle({left:o.x*W,top:o.y*H,radius:o.r*u,fill:o.c,stroke:o.st||null,strokeWidth:(o.sw||0)*u,opacity:o.op==null?1:o.op,selectable:!o.lk,evented:!o.lk,shadow:shadow(o.sh)}))},
      E:function(o){return add(new F.Ellipse({left:o.x*W,top:o.y*H,rx:o.rx*u,ry:o.ry*u,fill:o.c,angle:o.a||0,opacity:o.op==null?1:o.op,selectable:!o.lk,evented:!o.lk}))},
      star:function(o){var pts=[],n=o.n||5,R=o.r*u,r=R*(o.in||.45);for(var i=0;i<n*2;i++){var a=Math.PI*i/n-Math.PI/2,rr=i%2?r:R;pts.push({x:Math.cos(a)*rr,y:Math.sin(a)*rr})}
        return add(new F.Polygon(pts,{left:o.x*W,top:o.y*H,fill:o.c,stroke:o.st||null,strokeWidth:(o.sw||0)*u,strokeLineJoin:'round',angle:o.a||0,opacity:o.op==null?1:o.op,selectable:!o.lk,evented:!o.lk}))},
      poly:function(pts,o){return add(new F.Polygon(pts.map(function(p){return {x:p[0]*W,y:p[1]*H}}),{left:o.x*W,top:o.y*H,fill:o.c,opacity:o.op==null?1:o.op,selectable:!o.lk,evented:!o.lk}))},
      // Bingkai foto kosong: pilih lalu tekan "Ganti foto".
      P:function(o){var id=uid(),dark=!!o.dark,fill=dark?'rgba(255,255,255,.16)':'rgba(255,255,255,.6)',st=dark?'rgba(255,255,255,.75)':'rgba(13,26,48,.35)';
        var common={left:o.x*W,top:o.y*H,fill:fill,stroke:st,strokeWidth:u*.005,strokeDashArray:[u*.018,u*.012],strokeUniform:true,vxPhoto:{shape:o.r?'circle':'rect',rx:(o.rx||0)*u},vxId:id};
        var shape=o.r?new F.Circle(Object.assign({radius:o.r*u},common)):new F.Rect(Object.assign({width:o.w*W,height:o.h*H,rx:(o.rx||0)*u,ry:(o.rx||0)*u},common));
        add(shape);
        var ls=Math.min(o.r?o.r*u*.32:Math.min(o.w*W,o.h*H)*.16,u*.06);
        add(new F.Textbox(o.label||'+ Foto',{left:o.x*W,top:o.y*H,width:(o.r?o.r*2*u:o.w*W)*.9,fontSize:ls,fontFamily:'Poppins',fontWeight:'600',fill:dark?'#fff':'#41506b',textAlign:'center',selectable:false,evented:false,vxFor:id}));
        return shape;
      },
      stars:function(n,seed,c,max){var s=seed||7;var rnd=function(){s=(s*9301+49297)%233280;return s/233280};for(var i=0;i<n;i++)add(new F.Circle({left:rnd()*W,top:rnd()*H,radius:u*(.003+rnd()*(max||.006)),fill:c||'#fff',opacity:.5+rnd()*.5,selectable:false,evented:false}))}
    };
  }

  var TEMPLATES=[
    {id:'ut-balon',name:'Balon Pastel',product:'Banner Ulang Tahun',build:function(k){var w=k.wide;
      k.bg(['#ffe3ef','#e3efff']);
      [['#ff7eb6',.12,.16,.09],['#ffd166',.24,.1,.07],['#7cc6ff',.88,.15,.09],['#b39cff',.77,.08,.065],['#ff7eb6',.92,.84,.07],['#7cc6ff',.08,.86,.065]].forEach(function(b){k.R({x:b[1],y:b[2]+b[3]*1.9*k.u/k.H,w:.002,h:b[3]*1.6*k.u/k.H,c:'#9aa6bd',lk:1});k.E({x:b[1],y:b[2],rx:b[3]*.82,ry:b[3],c:b[0]})});
      k.C({x:w?.3:.5,y:w?.56:.5,r:w?.27:.21,c:'#fff',sh:'rgba(255,79,139,.35)'});
      k.P({x:w?.3:.5,y:w?.56:.5,r:w?.25:.195});
      k.T('HAPPY BIRTHDAY',{x:w?.66:.5,y:w?.24:.18,s:w?.12:.1,f:'Luckiest Guy',c:'#ff4f8b',st:'#fff',sw:.018,w:w?.6:.9});
      k.T('Aiman',{x:w?.66:.5,y:w?.52:.78,s:w?.17:.13,f:'Pacifico',c:'#3b3ec9',w:w?.6:.9});
      k.T('ulang tahun yang ke-1',{x:w?.66:.5,y:w?.72:.9,s:.05,f:'Poppins',wt:'600',c:'#5b6880',w:w?.6:.9});
      k.star({x:w?.47:.79,y:w?.82:.58,r:.05,c:'#ffd166'});k.star({x:w?.9:.2,y:w?.82:.6,r:.035,c:'#ff7eb6'});}},
    {id:'ut-safari',name:'Safari Hijau',product:'Banner Ulang Tahun',build:function(k){var w=k.wide;
      k.bg('#f6ecd2');
      [[.0,.0,.3,.2,'#5d9b4b',-20],[.18,-.02,.22,.12,'#7fbf5d',15],[1,0,.3,.2,'#5d9b4b',20],[.82,-.02,.22,.12,'#7fbf5d',-15],[0,1,.32,.18,'#5d9b4b',15],[1,1,.32,.18,'#5d9b4b',-15],[.5,1.04,.5,.14,'#7fbf5d',0]].forEach(function(l){k.E({x:l[0],y:l[1],rx:l[2],ry:l[3],c:l[4],a:l[5],lk:1})});
      k.R({x:w?.3:.5,y:w?.55:.5,w:w?.34:.46,h:w?.62:.4,r:.03,c:'#fff',sh:'rgba(60,80,30,.35)'});
      k.P({x:w?.3:.5,y:w?.55:.5,w:w?.31:.42,h:w?.56:.36,rx:.02});
      k.T('Happy Birthday',{x:w?.68:.5,y:w?.25:.17,s:w?.1:.085,f:'Pacifico',c:'#2f6b2f',w:w?.58:.9});
      k.T('RAKA',{x:w?.68:.5,y:w?.5:.79,s:w?.2:.14,f:'Luckiest Guy',c:'#e07b00',st:'#fff',sw:.02,w:w?.58:.9});
      k.C({x:w?.68:.82,y:w?.76:.24,r:.075,c:'#e07b00',st:'#fff',sw:.012});
      k.T('3',{x:w?.68:.82,y:w?.765:.245,s:.1,f:'Luckiest Guy',c:'#fff',w:.15});
      k.T('Wild One Party',{x:w?.68:.5,y:w?.92:.9,s:.045,f:'Fredoka',wt:'700',c:'#2f6b2f',w:w?.58:.9});}},
    {id:'ut-space',name:'Luar Angkasa',product:'Banner Ulang Tahun',build:function(k){var w=k.wide;
      k.bg(['#0b1442','#3a1c71']);k.stars(70,11,'#fff');
      k.C({x:.87,y:.45,r:.08,c:'#ff8a5c',lk:1});k.E({x:.87,y:.45,rx:.14,ry:.028,c:'rgba(255,214,102,.8)',a:-18,lk:1});
      k.C({x:.1,y:.88,r:.07,c:'#5cc8ff',lk:1});
      k.C({x:w?.3:.5,y:w?.56:.5,r:w?.27:.21,c:'#ffd54a',sh:'rgba(255,213,74,.6)'});
      k.P({x:w?.3:.5,y:w?.56:.5,r:w?.25:.195,dark:1});
      k.T('HAPPY BIRTHDAY',{x:w?.67:.5,y:w?.24:.16,s:w?.13:.1,f:'Bebas Neue',c:'#ffd54a',cs:120,w:w?.6:.9});
      k.T('ARKAN',{x:w?.67:.5,y:w?.5:.79,s:w?.2:.14,f:'Luckiest Guy',c:'#fff',st:'#7b5cff',sw:.022,w:w?.6:.9});
      k.T('5th Birthday · To the Moon!',{x:w?.67:.5,y:w?.72:.9,s:.045,f:'Poppins',wt:'600',c:'#cdd6ff',w:w?.6:.9});}},
    {id:'ut-princess',name:'Princess Pink',product:'Banner Ulang Tahun',build:function(k){var w=k.wide;
      k.bg(['#ffd1e8','#fff3f9']);
      for(var i=0;i<14;i++)k.C({x:(i+.5)/14,y:0,r:.045,c:'#ff9fcb',lk:1});
      k.C({x:w?.3:.5,y:w?.58:.52,r:w?.26:.2,c:'#fff',sh:'rgba(214,51,132,.4)'});
      k.P({x:w?.3:.5,y:w?.58:.52,r:w?.24:.185});
      k.poly([[0,.06],[.04,0],[.07,.05],[.1,0],[.13,.05],[.16,0],[.2,.06],[.2,.1],[0,.1]].map(function(p){return [p[0]*k.u/k.W,p[1]*k.u/k.H]}),{x:w?.3:.5,y:w?.58-(.3*k.u/k.H):.52-(.24*k.u/k.H),c:'#f5b700'});
      k.T('Happy Birthday',{x:w?.67:.5,y:w?.27:.14,s:w?.13:.1,f:'Great Vibes',c:'#d63384',w:w?.6:.9});
      k.T('Alesha',{x:w?.67:.5,y:w?.52:.8,s:w?.15:.12,f:'Playfair Display',wt:'900',c:'#8a1c5a',w:w?.6:.9});
      k.T('turns 7 ♡',{x:w?.67:.5,y:w?.71:.91,s:.055,f:'Poppins',wt:'600',c:'#d63384',w:w?.6:.9});}},
    {id:'ws-navy',name:'Navy Gold Elegan',product:'Banner Wisuda',build:function(k){
      k.bg(['#0d1f45','#173a7a']);
      k.R({x:.5,y:.035,w:1,h:.004,c:'#d4af37',lk:1});k.R({x:.5,y:.965,w:1,h:.004,c:'#d4af37',lk:1});
      k.T('CONGRATULATIONS',{x:.5,y:.075,s:.12,f:'Bebas Neue',c:'#d4af37',cs:150});
      k.T('Happy Graduation 2026',{x:.5,y:.12,s:.07,f:'Great Vibes',c:'#fff'});
      k.R({x:.5,y:.4,w:.86,h:.46,r:.03,c:'#d4af37'});
      k.P({x:.5,y:.4,w:.82,h:.445,rx:.025,dark:1});
      k.T('Nadia Putri Lestari',{x:.5,y:.69,s:.1,f:'Playfair Display',wt:'900',c:'#fff',w:.9});
      k.T('S.Kom',{x:.5,y:.735,s:.075,f:'Poppins',wt:'800',c:'#d4af37'});
      k.T('Universitas Contoh Tangerang',{x:.5,y:.77,s:.05,f:'Poppins',c:'#cfd8ee',w:.9});
      k.T('Terima kasih Ayah, Ibu, dan semua yang selalu mendukung.',{x:.5,y:.86,s:.06,f:'Dancing Script',wt:'700',c:'#fff',w:.82});}},
    {id:'ws-pastel',name:'Bunga Pastel',product:'Banner Wisuda',build:function(k){
      k.bg('#fff6ee');
      k.C({x:0,y:0,r:.45,c:'#f6c9cf',lk:1});k.C({x:1,y:.02,r:.3,c:'#cfe3c9',lk:1});k.C({x:1,y:1,r:.5,c:'#f6c9cf',lk:1});k.C({x:0,y:.98,r:.3,c:'#cfe3c9',lk:1});
      k.T('Happy Graduation',{x:.5,y:.1,s:.13,f:'Great Vibes',c:'#b5656b',w:.95});
      k.C({x:.5,y:.36,r:.44,c:'#fff',sh:'rgba(181,101,107,.35)'});
      k.P({x:.5,y:.36,r:.41});
      k.T('Dimas Pratama',{x:.5,y:.62,s:.11,f:'Playfair Display',wt:'700',c:'#3d2b2b',w:.9});
      k.T('S.E.',{x:.5,y:.665,s:.075,f:'Poppins',wt:'600',c:'#b5656b'});
      k.T('Fakultas Ekonomi · Universitas Contoh',{x:.5,y:.71,s:.045,f:'Poppins',c:'#6b5656',w:.9});
      k.T('CLASS OF 2026',{x:.5,y:.8,s:.06,f:'Montserrat',wt:'800',c:'#3d2b2b',cs:300});
      k.T('“Ilmu yang bermanfaat, langkah yang berkah.”',{x:.5,y:.88,s:.055,f:'Poppins',it:1,c:'#6b5656',w:.82});}},
    {id:'us-promo',name:'Promo Merah',product:'Banner Usaha',build:function(k){
      k.bg('#d7261e');
      k.poly([[.58,0],[1,0],[1,1],[.48,1]],{x:.76,y:.5,c:'#ffcc00',lk:1});
      k.T('WARUNG BU SRI',{x:.27,y:.1,s:.09,f:'Poppins',wt:'800',c:'#ffcc00',w:.5,al:'left'});
      k.T('PROMO SPESIAL',{x:.27,y:.34,s:.19,f:'Bebas Neue',c:'#fff',w:.5,al:'left',lh:.9});
      k.T('Diskon s/d 30% semua menu setiap hari Jumat',{x:.27,y:.67,s:.06,f:'Poppins',wt:'600',c:'#fff',w:.5,al:'left'});
      k.R({x:.74,y:.47,w:.3,h:.66,r:.03,c:'#fff',a:3,sh:'rgba(0,0,0,.3)'});
      k.P({x:.74,y:.47,w:.28,h:.6,rx:.02,label:'+ Foto produk'});
      k.C({x:.9,y:.78,r:.15,c:'#d7261e',st:'#fff',sw:.015});
      k.T('Mulai\nRp15rb',{x:.9,y:.78,s:.065,f:'Poppins',wt:'800',c:'#fff',w:.13});
      k.R({x:.5,y:.93,w:1,h:.14,c:'#1b1b1b',lk:1});
      k.T('WA 0812-3456-7890  ·  Jl. Raya Contoh No. 12, Tangerang',{x:.5,y:.93,s:.055,f:'Poppins',wt:'600',c:'#fff',w:.95});}},
    {id:'us-kafe',name:'Kafe Cokelat',product:'Banner Usaha',build:function(k){
      k.bg(['#4a2c1d','#2b1810']);
      k.C({x:.78,y:.5,r:.48,c:'#d9b48f',lk:1,op:.25});
      k.C({x:.78,y:.5,r:.42,c:'#f3e4d0'});
      k.P({x:.78,y:.5,r:.39,label:'+ Foto menu'});
      k.T('Kopi Senja',{x:.3,y:.2,s:.2,f:'Playfair Display',wt:'900',c:'#f3e4d0',w:.55});
      k.T('ngopi santai, cerita panjang',{x:.3,y:.38,s:.08,f:'Dancing Script',wt:'700',c:'#e8b77c',w:.55});
      k.T('Es Kopi Susu ........ 18K\nAmericano ............. 15K\nRoti Bakar ............. 20K',{x:.3,y:.65,s:.065,f:'Poppins',wt:'600',c:'#fff',w:.5,al:'left',lh:1.35});
      k.T('BUKA 10.00 – 22.00',{x:.3,y:.9,s:.055,f:'Montserrat',wt:'800',c:'#e8b77c',cs:200,w:.55});}},
    {id:'ac-biru',name:'Spanduk Acara',product:'Banner Acara',build:function(k){
      k.bg(['#1668e8','#0b3a94']);
      k.poly([[0,0],[.22,0],[.14,1],[0,1]],{x:.11,y:.5,c:'#f5b700',lk:1});
      k.C({x:.11,y:.5,r:.36,c:'#fff'});
      k.P({x:.11,y:.5,r:.33,label:'+ Logo'});
      k.T('MERIAHKAN',{x:.6,y:.16,s:.12,f:'Montserrat',wt:'800',c:'#ffd54a',cs:300,w:.72});
      k.T('HUT RI KE-81',{x:.6,y:.45,s:.36,f:'Bebas Neue',c:'#fff',w:.72});
      k.T('Lomba & Jalan Sehat Warga RT 05 / RW 03',{x:.6,y:.72,s:.085,f:'Poppins',wt:'600',c:'#fff',w:.72});
      k.T('Minggu, 16 Agustus 2026 · Lapangan Bulu Tangkis',{x:.6,y:.88,s:.075,f:'Poppins',c:'#cfe0ff',w:.72});}},
    {id:'ps-opening',name:'Grand Opening',product:'Poster Custom',build:function(k){
      k.bg('#121212');
      k.C({x:.5,y:.38,r:.5,c:'#f5b700',lk:1});
      k.T('GRAND',{x:.5,y:.1,s:.2,f:'Bebas Neue',c:'#fff',cs:100});
      k.T('OPENING',{x:.5,y:.2,s:.2,f:'Bebas Neue',c:'#121212',st:'#fff',sw:.012,cs:100});
      k.R({x:.5,y:.47,w:.7,h:.3,r:.03,c:'#fff',a:-3});
      k.P({x:.5,y:.47,w:.66,h:.27,rx:.02,label:'+ Foto tempat/produk'});
      k.T('Nama Toko Kamu',{x:.5,y:.665,s:.085,f:'Poppins',wt:'800',c:'#121212'});
      k.T('Sabtu, 10 Januari 2027 · Gratis 1 minuman untuk 50 pembeli pertama!',{x:.5,y:.82,s:.045,f:'Poppins',c:'#e6e6e6',w:.8});
      k.R({x:.5,y:.93,w:1,h:.1,c:'#f5b700',lk:1});
      k.T('Jl. Contoh Raya No. 1, Tangerang · WA 0812-0000-0000',{x:.5,y:.93,s:.04,f:'Poppins',wt:'600',c:'#121212',w:.95});}},
    {id:'ud-awan',name:'Undangan Awan Ceria',product:'Kartu Undangan',build:function(k){
      k.bg(['#bfe6ff','#f2fbff']);
      [[.15,.1,.2,.07],[.85,.16,.22,.07],[.2,.95,.3,.08],[.8,.97,.3,.08]].forEach(function(c){k.E({x:c[0],y:c[1],rx:c[2],ry:c[3],c:'#fff',lk:1})});
      k.T("You're invited!",{x:.5,y:.1,s:.11,f:'Pacifico',c:'#1668e8'});
      k.C({x:.5,y:.32,r:.27,c:'#fff',sh:'rgba(22,104,232,.3)'});
      k.P({x:.5,y:.32,r:.25});
      k.T('Ulang Tahun ke-5',{x:.5,y:.53,s:.07,f:'Fredoka',wt:'700',c:'#ff6b6b'});
      k.T('KENZO',{x:.5,y:.6,s:.16,f:'Luckiest Guy',c:'#f5b700',st:'#fff',sw:.02});
      k.T('Minggu, 12 Januari 2027\nPukul 15.00 WIB\nJl. Melati No. 8, Tangerang',{x:.5,y:.75,s:.055,f:'Poppins',wt:'600',c:'#22304a',lh:1.3});
      k.T('Kepada: ......................',{x:.5,y:.87,s:.05,f:'Poppins',c:'#5b6880'});}},
    {id:'st-bulat',name:'Label Bulat',product:'Stiker',build:function(k){
      k.C({x:.5,y:.5,r:.49,c:'#16a34a'});k.C({x:.5,y:.5,r:.43,c:'rgba(0,0,0,0)',st:'#fff',sw:.012,lk:1});
      k.T('DAPUR\nMAMA RINA',{x:.5,y:.44,s:.14,f:'Poppins',wt:'800',c:'#fff',w:.75,lh:.95});
      k.T('homemade · halal',{x:.5,y:.66,s:.07,f:'Dancing Script',wt:'700',c:'#fff59d',w:.7});}},
    {id:'gk-foto',name:'Foto Bulat',product:'Gantungan Kunci',build:function(k){
      k.bg('#fff');k.C({x:.5,y:.5,r:.49,c:'#1668e8'});
      k.P({x:.5,y:.45,r:.36,dark:1});
      k.T('Kenzo',{x:.5,y:.88,s:.11,f:'Fredoka',wt:'700',c:'#fff',w:.6});}},
    {id:'ks-teks',name:'Kaos Teks Bold',product:'Baju Custom',build:function(k){
      k.T('SEMARAK',{x:.5,y:.3,s:.22,f:'Bebas Neue',c:'#d7261e',cs:60});
      k.T('17 AGUSTUS',{x:.5,y:.47,s:.17,f:'Bebas Neue',c:'#fff',st:'#d7261e',sw:.012});
      k.star({x:.5,y:.64,r:.07,c:'#f5b700'});
      k.T('RT 05 · 2026',{x:.5,y:.77,s:.08,f:'Montserrat',wt:'800',c:'#1b1b1b',cs:200});}},
    {id:'rv-card',name:'Kartu Ulasan',product:'Google Review Card',build:function(k){
      k.bg('#ffffff');k.R({x:.5,y:.04,w:1,h:.08,c:'#1668e8',lk:1});
      k.T('Nama Usaha Kamu',{x:.33,y:.24,s:.085,f:'Poppins',wt:'800',c:'#0d1a30',w:.6,al:'left'});
      k.T('Puas dengan layanan kami? Scan & beri ulasan, ya!',{x:.33,y:.5,s:.065,f:'Poppins',c:'#41506b',w:.6,al:'left'});
      [0,1,2,3,4].forEach(function(i){k.star({x:.1+i*.075,y:.74,r:.05,c:'#f5b700'})});
      k.R({x:.81,y:.52,w:.3,h:.3*k.W/k.H,r:.03,c:'#f1f4f9'});
      k.P({x:.81,y:.52,w:.27,h:.27*k.W/k.H,rx:.02,label:'+ QR / Logo'});}}
  ];
  TEMPLATES.forEach(function(t){var p=PRODUCTS.find(function(x){return x.name===t.product});t.formats=p.formats;});
  window.VXT={FORMATS:FORMATS,PRODUCTS:PRODUCTS,TEMPLATES:TEMPLATES,kit:kit,dims:dims};
})();
