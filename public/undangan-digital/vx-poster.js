/* Gambar undangan 1080x1920 untuk diunduh atau dijadikan status. Butuh vx-fx.js (huruf judul per tema). */
(function(){
  var W=1080,H=1920,A='/assets/undangan-digital/',BL=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'],HR=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
  var muat=function(u){return new Promise(function(ok){var i=new Image();i.onload=function(){ok(i)};i.onerror=function(){ok(null)};i.src=u})};
  var fonts={};function huruf(nama,berkas){var k=nama+berkas;return fonts[k]||(fonts[k]=new FontFace(nama,'url(/assets/fonts/'+berkas+'.woff2)').load().then(function(f){document.fonts.add(f)}).catch(function(){}))}
  function tunggu(f){return new Promise(function(ok){var n=0;(function c(){var ada=false;document.fonts.forEach(function(x){if(x.family.replace(/["']/g,'')===f&&x.status==='loaded')ada=true});if(ada||n++>40)return ok();setTimeout(c,75)})()})}
  function tgl(s,hari){var p=String(s||'').split('-');if(p.length<3)return '';var d=new Date(+p[0],p[1]-1,+p[2]);return (hari?HR[d.getDay()]+', ':'')+d.getDate()+' '+BL[d.getMonth()]+' '+d.getFullYear()}
  var jam=function(a,b){return a?a.replace(':','.')+(b?' - '+b.replace(':','.'):'')+' WIB':''};
  function muatkan(x,t,maks,px,fam,berat){do{x.font=(berat||400)+' '+px+'px '+fam;px-=2}while(x.measureText(t).width>maks&&px>22);return px+2}
  function potong(x,t,maks){var o=[],b='';String(t).split(/\s+/).forEach(function(w){var c=b?b+' '+w:w;if(b&&x.measureText(c).width>maks){o.push(b);b=w}else b=c});if(b)o.push(b);return o}
  function kotak(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
  function tautan(x,l){if(!l)return;x.font='600 30px Inter,system-ui,sans-serif';var w=x.measureText(l).width+56;x.fillStyle='rgba(255,255,255,.94)';kotak(x,(W-w)/2,H-104,w,62,31);x.fill();x.fillStyle='#111827';x.textAlign='center';x.textBaseline='middle';x.fillText(l,W/2,H-72)}
  function gambar(cv,o){ // {jenis,tema,d,link}
    var t=o.tema,d=o.d||{},no=cv._no=(cv._no||0)+1,ul=o.jenis==='ultah',nk=o.jenis==='nikah';
    var fo=window.VXFX&&VXFX.fontOf&&!ul?VXFX.fontOf(o.jenis+':'+t.id):null,fam=fo?fo.family.replace(/'/g,''):'';
    var kerja=[muat(A+(ul?'poster/':nk?'nikah/':'khitan/')+t.id+'.webp'),
      nk&&t.adat&&d.karakter!=='none'?muat(A+'adat/'+t.id+'/couple-'+(d.karakter==='hijab'&&t.hijab?'hijab':'modern')+'.webp'):o.jenis==='khitan'?muat(A+'motion/anak-koko.webp'):null];
    if(ul)kerja.push(huruf('Lilita One','lilita-one'),huruf('Fredoka','fredoka-700'));else kerja.push(huruf('Cormorant','cormorant-600'),huruf('Playfair Display','playfair-500'),fam?tunggu(fam):null);
    return Promise.all(kerja).then(function(r){if(no!==cv._no)return false;
      cv.width=W;cv.height=H;var x=cv.getContext('2d'),bg=r[0],cp=r[1];x.fillStyle=t.bg||'#eee';x.fillRect(0,0,W,H);if(bg)x.drawImage(bg,0,0,W,H);x.textAlign='center';x.lineJoin='round';
      if(ul){var L='"Lilita One",system-ui,sans-serif',acc=t.acc,tepi=function(s,px,y,f,st,lw){x.font=px+'px '+L;x.lineWidth=lw;x.strokeStyle=st;x.fillStyle=f;x.strokeText(s,W/2,y);x.fillText(s,W/2,y)};
        x.textBaseline='middle';x.font='54px '+L;var jd='Undangan '+(d.judul||'Ulang Tahun'),w=Math.min(960,x.measureText(jd).width+130);x.fillStyle='#fff';kotak(x,(W-w)/2,52,w,108,30);x.fill();x.fillStyle=acc;kotak(x,(W-w)/2+9,61,w-18,90,22);x.fill();x.fillStyle=t.btn||'#fff';x.fillText(jd,W/2,108,w-60);
        var px=muatkan(x,d.nama||'Nama Anak',930,184,L);tepi(d.nama||'Nama Anak',px,278,'#fff',acc,28);
        if(d.usia){x.font='66px '+L;var a='yang ke-',wa=x.measureText(a).width;x.font='170px '+L;var wu=x.measureText(d.usia).width,x0=(W-wa-wu-26)/2;x.textAlign='left';x.lineWidth=16;x.strokeStyle=acc;x.fillStyle='#fff';x.font='66px '+L;x.strokeText(a,x0,430);x.fillText(a,x0,430);x.lineWidth=28;x.strokeStyle='#1f3fbf';x.fillStyle='#ffd21f';x.font='170px '+L;x.strokeText(d.usia,x0+wa+26,424);x.fillText(d.usia,x0+wa+26,424)}
        var B=[tgl(d.tanggal,true),jam(d.jamMulai,d.jamSelesai),d.tempat].filter(Boolean),y=H-140-B.length*122;x.textAlign='center';B.forEach(function(s){x.fillStyle=acc;kotak(x,130,y,820,104,52);x.fill();x.fillStyle='#fff';kotak(x,140,y+10,800,84,42);x.fill();x.fillStyle='#1f1f1f';muatkan(x,s,720,48,'Fredoka,system-ui,sans-serif',700);x.fillText(s,W/2,y+54);y+=122});
        tautan(x,o.link);return true}
      var ink=t.ink,ac=t.acc,F=(fam?'"'+fam+'",':'')+(t.name_font==='serif'||(fo&&fo.style==='rise')?'"Playfair Display",Georgia,serif':'"Great Vibes",cursive'),C='Cormorant,Georgia,serif',way=t.cerita==='wayang',M=way?640:880,sk=fo?fo.scale:1;
      if(cp){if(nk)x.drawImage(cp,162,1920-756-112,756,756);else{var g=330,gh=g*cp.naturalHeight/cp.naturalWidth;x.drawImage(cp,W-g-40,H-gh-130,g,gh)}}
      var B2=[],tb=function(s,px,f,b,c,lh,ls){B2.push([s,px,f,b,c,lh,ls||0])};
      tb(nk?'Pernikahan':'Tasyakuran khitanan',52,C,600,ac,84);
      var nm=nk?[d.wanita||'Mempelai Wanita',d.pria||'Mempelai Pria']:[d.nama||'Nama Anak'],dasar=(fo&&fo.style==='write'?178:132)*sk,mp=Math.min.apply(null,nm.map(function(s){return muatkan(x,s,M,dasar,F)}));
      nm.forEach(function(s,i){if(i)tb('&',Math.min(92,mp),F,400,ac,Math.min(92,mp)*1.12);tb(s,mp,F,400,ink,mp*1.16)});
      if(!nk&&d.usia)tb('Usia '+d.usia+' tahun',50,C,600,ink,80);
      var dt=nk?(d.akadTanggal||d.resepsiTanggal||d.tanggal):d.tanggal;if(dt)tb(tgl(dt,true),52,C,600,ink,96);
      var j=nk?(d.akadTanggal?jam(d.akadMulai,d.akadSelesai):jam(d.resepsiMulai,d.resepsiSelesai)):jam(d.jamMulai,d.jamSelesai);if(j)tb(j,44,C,600,ink,60);
      var tp=nk?(d.resepsiTempat||d.akadTempat):d.tempat;if(tp){x.font='600 46px '+C;potong(x,tp,M).slice(0,2).forEach(function(s){tb(s,46,C,600,ink,58)})}
      var tot=B2.reduce(function(s,b){return s+b[5]},0),tengah=H*(way?.585:nk&&(t.adat||t.cerita)?.335:.47),yy=Math.max(150,tengah-tot/2);x.textBaseline='middle';
      B2.forEach(function(b){x.font=b[3]+' '+b[1]+'px '+b[2];x.fillStyle=b[4];x.fillText(b[0],W/2,yy+b[5]/2,M+60);yy+=b[5]});
      tautan(x,o.link);return true})}
  function qr(url,judul){return new Promise(function(ok,no){if(window.qrcode)return ok();var s=document.createElement('script');s.src='/admin/qr-review/qrcode.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)}).then(function(){
    var q=qrcode(0,'M');q.addData(url);q.make();var n=q.getModuleCount(),c=document.createElement('canvas'),k=Math.floor(860/n),z=k*n;c.width=1080;c.height=1240;var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1080,1240);x.fillStyle='#000';
    for(var a=0;a<n;a++)for(var b=0;b<n;b++)if(q.isDark(a,b))x.fillRect((1080-z)/2+b*k,110+a*k,k,k);
    x.textAlign='center';x.fillStyle='#111827';muatkan(x,judul,940,58,'Inter,system-ui,sans-serif',700);x.fillText(judul,540,1080);muatkan(x,url.replace(/^https?:\/\//,''),940,34,'Inter,system-ui,sans-serif',500);x.fillText(url.replace(/^https?:\/\//,''),540,1150);return c})}
  function simpan(c,nama,tipe){return new Promise(function(ok,no){c.toBlob(function(b){if(!b)return no();var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=nama;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},6e4);ok()},tipe||'image/png',.92)})}
  window.VXPOSTER={gambar:gambar,qr:qr,simpan:simpan};
})();
