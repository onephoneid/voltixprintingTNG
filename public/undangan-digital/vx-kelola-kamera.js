/* Pengaturan Kamera Tamu di halaman pemilik: nyalakan, QR meja, pilih favorit, unduh semua, cetak. */
window.VXKELOLA=function(o){
  var box=document.getElementById('kam');if(!box)return;
  var X=null,fav={},WA='6283893793285',esc=o.esc,toast=o.toast,copy=o.copy;
  var $=function(s){return box.querySelector(s)};
  var link=function(){return location.origin+(o.album?'/album/':'/foto/')+(X.slug||X.id)};
  var LS='vxkam:fav:'+o.id;try{fav=JSON.parse(localStorage.getItem(LS)||'{}')||{}}catch(e){}
  var css=document.createElement('style');css.textContent=
    '#kam .k-on{display:flex;align-items:center;justify-content:space-between;gap:14px;background:var(--soft);border-radius:14px;padding:12px 14px}#kam .k-on b{color:var(--ink);display:block}#kam .k-on small{color:var(--sub);font-size:13px;line-height:1.4;display:block}'+
    '#kam .sw{flex:0 0 auto;width:56px;height:32px;border-radius:99px;border:0;background:#cbd5e1;position:relative;cursor:pointer}#kam .sw::after{content:"";position:absolute;left:4px;top:4px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .15s}#kam .sw[aria-checked=true]{background:var(--green)}#kam .sw[aria-checked=true]::after{transform:translateX(24px)}'+
    '#kam .films{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}#kam .films button{border:2px solid transparent;background:none;border-radius:12px;padding:3px 3px 7px;font-size:12px;font-weight:700;cursor:pointer;color:var(--ink)}#kam .films button[aria-pressed=true]{border-color:var(--blue);background:#eff6ff}#kam .films img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:9px;display:block;margin-bottom:5px}'+
    '#kam select,#kam .ti{width:100%;border:1px solid var(--line);border-radius:12px;padding:11px 12px;font-size:14px;background:#fff}#kam .g2{display:grid;grid-template-columns:1fr 1fr;gap:12px}'+
    '#kam .stat{font-size:14px;font-weight:600;color:var(--ink);background:#eff6ff;border-radius:12px;padding:11px 14px;margin:14px 0 0;line-height:1.5}'+
    '#kam .ph{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px;margin-top:12px}#kam .ph div{position:relative;border-radius:10px;overflow:hidden;background:#e2e8f0;aspect-ratio:3/4}#kam .ph img{width:100%;height:100%;object-fit:cover;display:block}#kam .ph span{position:absolute;left:0;right:0;bottom:0;padding:16px 8px 6px;font-size:11.5px;font-weight:600;color:#fff;background:linear-gradient(transparent,#000a);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}'+
    '#kam .ph button{position:absolute;top:4px;width:36px;height:36px;border-radius:50%;border:0;background:#0f172ab8;color:#fff;font-size:16px;line-height:1;cursor:pointer}#kam .ph .s{left:4px}#kam .ph .s[aria-pressed=true]{background:#f5b700;color:#241a00}#kam .ph .d{right:4px}'+
    '#kam h3{font-size:15px;color:var(--ink);margin:22px 0 0}@media(max-width:620px){#kam .films{grid-template-columns:repeat(3,minmax(0,1fr))}#kam .g2{grid-template-columns:1fr}}';
  if(!document.getElementById('vxkk')){css.id='vxkk';document.head.appendChild(css)}
  function w(ms){return new Date(ms).toLocaleString('id-ID',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'})+' WIB'}
  function api(b){return fetch('/api/kamera',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({id:o.id,key:o.key},b))}).then(function(r){return r.json().then(function(x){if(!r.ok)throw new Error(x.error||'Gagal menyimpan.');return x})})}
  function babak(){var k=X.kamera;if(!k)return '';
    return {tunggu:k.buka?'Kamera terbuka otomatis '+w(k.buka)+'.':'Isi tanggal acara supaya kamera bisa terbuka otomatis.',kamera:'Kamera sedang terbuka'+(X.atur.paksa?' (kamu buka manual).':', tertutup '+w(k.tutup)+'.'),cuci:'Kamera sudah ditutup. Album terbuka '+w(k.terbit)+'.',album:'Album sudah terbuka untuk semua tamu.'}[k.fase]}
  function render(){
    var a=X.atur;
    if(!X.kuota){box.innerHTML='<h2>📸 Kamera Tamu</h2><p class="sub">Di hari acara, undangan berubah jadi kamera untuk semua tamu. Fitur ini ada di paket Premium dan Spesial.</p><div class="row2"><a class="btn pri" href="'+esc(o.edit)+'">Ganti paket</a><a class="btn ghost" href="/undangan-digital/kamera" target="_blank" rel="noopener">Coba contohnya</a></div>';return}
    box.innerHTML=(o.album?'<h2>📸 Atur kamera</h2><p class="sub">Tamu memotret tanpa pasang aplikasi. Albumnya terbuka sesuai pilihanmu di bawah.</p>':'<h2>📸 Kamera Tamu</h2><p class="sub">Di hari acara, undangan ini berubah jadi kamera. Tamu memotret tanpa pasang aplikasi, lalu albumnya terbuka bersama.</p>')+
      '<div class="k-on"><div><b>'+(a.aktif?'Kamera Tamu menyala':'Nyalakan Kamera Tamu')+'</b><small>'+(X.status==='lunas'?'Hingga '+X.kuota+' foto untuk acara ini.':'Mode coba: '+X.kuota+' foto. Jatah penuh aktif setelah lunas.')+'</small></div><button class="sw" id="sw" type="button" role="switch" aria-checked="'+a.aktif+'" aria-label="Kamera Tamu"></button></div>'+
      (a.aktif?'<p class="stat">'+esc(babak())+'</p><p class="tip">Perubahan sampai ke HP tamu dalam sekitar 1 menit.</p>'+
      '<div class="row2">'+(a.paksa?'<button class="btn ghost sm" type="button" data-p="">Kembali ke jadwal otomatis</button>':'')+(X.kamera.fase!=='kamera'?'<button class="btn ghost sm" type="button" data-p="kamera">Buka kamera sekarang</button>':'')+(X.kamera.fase!=='album'?'<button class="btn ghost sm" type="button" data-p="album">Buka album sekarang</button>':'')+'</div>'+
      '<label class="f">Gaya film</label><div class="films" id="films">'+Object.keys(VXFILM.daftar).map(function(k){return '<button type="button" data-f="'+k+'" aria-pressed="'+(a.preset===k)+'"><img alt="">'+VXFILM.daftar[k].nama+'</button>'}).join('')+'</div>'+
      '<div class="g2"><div><label class="f" for="kr">Album dibuka</label><select id="kr"><option value="besok">Besok pagi setelah acara, 09.00</option><option value="selesai">Saat acara selesai</option><option value="langsung">Langsung, selama acara</option></select></div><div><label class="f" for="km">Jepretan per tamu</label><select id="km">'+[6,12,18,24,30].concat([6,12,18,24,30].indexOf(a.maks)<0?[a.maks]:[]).map(function(n){return '<option value="'+n+'">'+n+' foto</option>'}).join('')+'</select></div></div>'+
      '<label class="f" for="kt">Misi foto <small style="font-weight:500;color:var(--sub)">(satu misi per baris, maksimal 10)</small></label><textarea id="kt" style="min-height:150px"></textarea><div class="row2"><button class="btn pri" id="ks" type="button">Simpan pengaturan</button></div>'+
      '<h3>QR untuk meja tamu</h3><p class="tip">Cetak ukuran A6, taruh di meja. Tamu tinggal scan untuk mulai memotret.</p><div class="row2"><button class="btn ghost" id="kq" type="button">Unduh kartu QR</button><button class="btn ghost" id="kl" type="button">Salin link kamera</button><a class="btn wa" target="_blank" rel="noopener noreferrer" href="https://wa.me/'+WA+'?text='+encodeURIComponent('Halo Voltix, saya mau cetak kartu QR Kamera Tamu untuk acara '+o.judul()+' (kode '+o.id+').')+'">Cetak di Voltix</a></div>':'')+
      ((a.aktif||X.foto.length)?'<h3>Foto masuk ('+X.foto.length+(a.aktif?' dari '+X.kuota:'')+')</h3>'+(X.foto.length?'<p class="tip">Tandai ★ sampai 9 foto untuk Lembar Kenangan A4. Foto yang dihapus hilang dari album.</p><div class="row2"><button class="btn pri sm" id="kz" type="button">Unduh semua (.zip)</button><button class="btn ghost sm" id="kc" type="button"></button></div><div class="ph" id="ph">'+X.foto.map(function(f,i){return '<div data-i="'+i+'"><img src="'+esc(f.url)+'" alt="Foto dari '+esc(f.nama)+'" loading="lazy"><button class="s" type="button" aria-label="Tandai favorit" aria-pressed="'+!!fav[f.path]+'">★</button><button class="d" type="button" aria-label="Hapus foto">×</button><span>'+esc(f.nama)+'</span></div>'}).join('')+'</div>':'<p class="tip">Belum ada foto. Kamu bisa buka kamera sekarang untuk mencobanya, lalu hapus fotonya.</p>')+'<div class="row2"><button class="btn ghost sm" id="kf" type="button">↻ Muat ulang foto</button></div>':'');
    if(a.aktif){$('#kr').value=a.rilis;$('#km').value=String(a.maks);$('#kt').value=a.misi.join('\n');
      box.querySelectorAll('#films button').forEach(function(b){VXFILM.contoh(0,b.dataset.f,150).then(function(c){b.querySelector('img').src=c.url}).catch(function(){})})}
    hitung()}
  function pilihan(){return X.foto.filter(function(f){return fav[f.path]})}
  function hitung(){var b=$('#kc');if(b)b.textContent='Buat Lembar Kenangan ('+pilihan().length+')'}
  function simpan(p,pesan){var a=X.atur,n={aktif:a.aktif,preset:a.preset,rilis:a.rilis,maks:a.maks,misi:a.misi,paksa:a.paksa};
    if($('#kt')){n.rilis=$('#kr').value;n.maks=+$('#km').value;n.misi=$('#kt').value.split('\n').map(function(s){return s.trim()}).filter(Boolean);n.preset=($('#films [aria-pressed=true]')||{dataset:{f:a.preset}}).dataset.f}
    return api({action:'atur',atur:Object.assign(n,p||{})}).then(function(x){X=x;render();toast(pesan||'Tersimpan ✓')}).catch(function(e){toast(e.message)})}
  function unduh(blob,n){var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=n;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},6e4)}
  function slug(){return o.judul().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'acara'}
  function muatJs(u){return window.qrcode?Promise.resolve():new Promise(function(ok,no){var s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
  function bagi(x,t,mw){var L=[],l='';t.split(' ').forEach(function(k){var c=l?l+' '+k:k;if(l&&x.measureText(c).width>mw){L.push(l);l=k}else l=c});L.push(l);return L}
  function kartuQR(){
    return muatJs('/admin/qr-review/qrcode.js').then(function(){return document.fonts.load('700 90px Fredoka')}).then(function(){
      var W=1240,H=1748,c=document.createElement('canvas');c.width=W;c.height=H;var x=c.getContext('2d');
      x.fillStyle='#0f1d3c';x.fillRect(0,0,W,H);x.fillStyle='#f5b700';x.fillRect(0,0,W,470);x.fillStyle='#241a00';x.textAlign='center';
      x.font='700 112px Fredoka,sans-serif';x.fillText('Kamu fotografernya!',W/2,205,W-120);x.font='600 54px Inter,sans-serif';bagi(x,o.judul(),W-200).slice(0,2).forEach(function(l,i){x.fillText(l,W/2,310+i*68,W-120)});
      var q=qrcode(0,'M');q.addData(link());q.make();var n=q.getModuleCount(),S=740,px=Math.floor((S-90)/n),of=(W-px*n)/2,oy=540;
      x.fillStyle='#fff';x.beginPath();if(x.roundRect)x.roundRect((W-S)/2,oy,S,S,48);else x.rect((W-S)/2,oy,S,S);x.fill();x.fillStyle='#0b1220';
      var y0=oy+(S-px*n)/2;for(var r=0;r<n;r++)for(var k=0;k<n;k++)if(q.isDark(r,k))x.fillRect(of+k*px,y0+r*px,px,px);
      x.fillStyle='#fff';x.font='700 58px Inter,sans-serif';x.fillText('Scan, izinkan kamera, jepret.',W/2,1400,W-120);
      x.fillStyle='#c3d0ea';x.font='500 42px Inter,sans-serif';x.fillText('Tanpa aplikasi. Semua foto masuk satu album.',W/2,1478,W-120);
      x.font='600 34px Inter,sans-serif';x.fillText(link().replace(/^https?:\/\//,''),W/2,1610,W-120);x.fillStyle='#f5b700';x.fillText('Voltix Printing',W/2,1672);
      return new Promise(function(ok){c.toBlob(function(b){unduh(b,'kartu-qr-'+slug()+'.png');ok()},'image/png')})})}
  function gambar(u){return new Promise(function(ok,no){var i=new Image();i.onload=function(){ok(i)};i.onerror=no;i.src=u})}
  function lembar(L){
    return Promise.all([Promise.all([document.fonts.load('700 90px Fredoka'),document.fonts.load('600 48px Fredoka')])].concat(L.map(function(f){return gambar(f.url)}))).then(function(R){var I=R.slice(1);
      var W=2480,H=3508,c=document.createElement('canvas');c.width=W;c.height=H;var x=c.getContext('2d');x.fillStyle='#eaf1fc';x.fillRect(0,0,W,H);
      x.textAlign='center';x.fillStyle='#0f172a';x.font='700 150px Fredoka,sans-serif';x.fillText(o.judul(),W/2,290,W-300);
      if(X.tanggal){x.font='500 62px Inter,sans-serif';x.fillStyle='#5b6b85';x.fillText(new Date(X.tanggal+'T00:00').toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})+', dari mata semua tamu',W/2,390,W-300)}
      var n=I.length,k=n===1?1:n<=4?2:3,b=Math.ceil(n/k),gx=56,aw=W-260,ah=H-480-200;var cw=Math.min((aw-gx*(k-1))/k,((ah-gx*(b-1))/b-120)*.75+48),ph=(cw-48)*4/3,ch=ph+144,ty=480+(ah-(b*ch+(b-1)*gx))/2;
      I.forEach(function(im,i){var r=Math.floor(i/k),isi=r===b-1?n-k*(b-1):k,x0=(W-(isi*cw+(isi-1)*gx))/2+(i%k)*(cw+gx),y0=ty+r*(ch+gx);
        x.save();x.shadowColor='rgba(15,23,42,.28)';x.shadowBlur=36;x.shadowOffsetY=16;x.fillStyle='#fff';x.fillRect(x0,y0,cw,ch);x.restore();
        var s=Math.max((cw-48)/im.width,ph/im.height),sw=(cw-48)/s,sh=ph/s;x.drawImage(im,(im.width-sw)/2,(im.height-sh)/2,sw,sh,x0+24,y0+24,cw-48,ph);
        x.fillStyle='#0f172a';x.font='600 48px Fredoka,sans-serif';x.fillText(L[i].nama,x0+cw/2,y0+ph+98,cw-60)});
      x.fillStyle='#5b6b85';x.font='600 40px Inter,sans-serif';x.fillText('Dicetak dari Kamera Tamu Voltix',W/2,H-90);
      return new Promise(function(ok){c.toBlob(function(b){unduh(b,'lembar-kenangan-'+slug()+'.jpg');ok()},'image/jpeg',.92)})})}
  /* ZIP tanpa kompresi (foto sudah terkompresi) */
  var T=null;function crc(u){if(!T){T=[];for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;T[n]=c>>>0}}var r=-1;for(var i=0;i<u.length;i++)r=T[(r^u[i])&255]^(r>>>8);return (r^-1)>>>0}
  function zip(F){var out=[],cd=[],of=0,te=new TextEncoder();F.forEach(function(f){var n=te.encode(f.n),c=crc(f.d),h=new DataView(new ArrayBuffer(30)),e=new DataView(new ArrayBuffer(46));
      h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,33,true);h.setUint32(14,c,true);h.setUint32(18,f.d.length,true);h.setUint32(22,f.d.length,true);h.setUint16(26,n.length,true);
      e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x800,true);e.setUint16(14,33,true);e.setUint32(16,c,true);e.setUint32(20,f.d.length,true);e.setUint32(24,f.d.length,true);e.setUint16(28,n.length,true);e.setUint32(42,of,true);
      out.push(h.buffer,n,f.d);cd.push(e.buffer,n);of+=30+n.length+f.d.length});
    var sz=0;cd.forEach(function(b){sz+=b.byteLength});var z=new DataView(new ArrayBuffer(22));z.setUint32(0,0x06054b50,true);z.setUint16(8,F.length,true);z.setUint16(10,F.length,true);z.setUint32(12,sz,true);z.setUint32(16,of,true);return new Blob(out.concat(cd,[z.buffer]),{type:'application/zip'})}
  function semua(b){var L=X.foto,F=[],i=0;b.disabled=true;
    (function lanjut(){if(i>=L.length)return Promise.resolve();var part=L.slice(i,i+4),m=i;i+=4;b.textContent='Mengunduh '+Math.min(i,L.length)+' dari '+L.length+'…';
      return Promise.all(part.map(function(f,j){return fetch(f.url).then(function(r){if(!r.ok)throw 0;return r.arrayBuffer()}).then(function(d){F[m+j]={n:String(L.length-m-j).padStart(3,'0')+'-'+(f.nama.replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'')||'tamu')+(/\.jpg$/.test(f.path)?'.jpg':'.webp'),d:new Uint8Array(d)}})})).then(lanjut)})()
      .then(function(){unduh(zip(F),'album-'+slug()+'.zip');toast('Album terunduh ✓')}).catch(function(){toast('Unduhan terputus. Coba lagi.')}).then(function(){b.disabled=false;b.textContent='Unduh semua (.zip)'})}
  box.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var a=X&&X.atur;
    if(b.id==='sw'){b.disabled=true;simpan({aktif:!a.aktif},a.aktif?'Kamera Tamu dimatikan':'Kamera Tamu menyala ✓').then(function(){b.disabled=false})}
    else if('p' in b.dataset)simpan({paksa:b.dataset.p},b.dataset.p==='kamera'?'Kamera terbuka ✓':b.dataset.p==='album'?'Album terbuka ✓':'Mengikuti jadwal acara ✓');
    else if(b.dataset.f)box.querySelectorAll('#films button').forEach(function(y){y.setAttribute('aria-pressed',String(y===b))});
    else if(b.id==='ks')simpan();
    else if(b.id==='kl')copy(link());
    else if(b.id==='kq')kartuQR().catch(function(){toast('Kartu QR gagal dibuat. Coba lagi.')});
    else if(b.id==='kf')muat();
    else if(b.id==='kz')semua(b);
    else if(b.id==='kc'){var L=pilihan();if(!L.length)return toast('Tandai ★ dulu foto favoritmu');b.disabled=true;lembar(L).then(function(){toast('Lembar Kenangan terunduh ✓')},function(){toast('Gagal membuat lembar. Coba lagi.')}).then(function(){b.disabled=false})}
    else if(b.classList.contains('s')){var f=X.foto[+b.parentNode.dataset.i];if(!fav[f.path]&&pilihan().length>=9)return toast('Maksimal 9 foto favorit');if(fav[f.path])delete fav[f.path];else fav[f.path]=1;b.setAttribute('aria-pressed',String(!!fav[f.path]));try{localStorage.setItem(LS,JSON.stringify(fav))}catch(er){}hitung()}
    else if(b.classList.contains('d')){var g=X.foto[+b.parentNode.dataset.i];if(!confirm('Hapus foto dari '+g.nama+'? Foto tidak bisa dikembalikan.'))return;b.disabled=true;api({action:'hapus',path:g.path}).then(function(){X.foto=X.foto.filter(function(y){return y!==g});delete fav[g.path];render();toast('Foto dihapus')}).catch(function(er){b.disabled=false;toast(er.message)})}});
  function muat(){return fetch('/api/kamera?id='+encodeURIComponent(o.id)+'&key='+encodeURIComponent(o.key),{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(x){if(!x.dukung)return;X=x;box.hidden=false;render()}).catch(function(){box.hidden=false;box.innerHTML='<h2>📸 Kamera Tamu</h2><p class="sub">Pengaturan kamera belum bisa dimuat. Muat ulang halaman ini.</p>'})}
  muat();
};
