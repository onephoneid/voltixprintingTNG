/* Pembayaran Voltix: QRIS + rekening BCA + unggah bukti transfer (pesanan langsung aktif).
   Ubah data rekening di sini saja. Tombol <a id="pay"> atau <a id="payBtn"> dengan data-harga dan data-id + data-key
   (undangan) atau data-nabung="1" (Nabung Nikah) diganti panel unggah bukti. Tanpa data itu, tombolnya tetap ke WhatsApp. */
(function(){
  var PAY={qris:'/assets/pembayaran/qris-bca.png',bank:'BCA',rek:'7655090851',an:'Rifki Kurniawan'};
  var css='.vxpay{border:1px solid #d5dbe6;border-radius:16px;padding:20px 18px;margin:16px 0;background:#fff;color:#1f2937;font-size:15px;line-height:1.5;text-align:left}.vxpay *{box-sizing:border-box}.vxpay [hidden]{display:none!important}'+
    '.vxpay h3{margin:0;font-size:18px;line-height:1.3;color:#111827}.vxpay p{margin:6px 0 0;color:#4b5563;font-size:14.5px}'+
    '.vxpay .hg{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap}.vxpay .hg b{font-size:26px;color:#111827;letter-spacing:-.02em}'+
    '.vxpay .qr{display:block;width:min(250px,72vw);height:auto;aspect-ratio:1;margin:14px auto 6px;background:#fff}'+
    '.vxpay .dl{display:block;text-align:center;font-weight:600;color:#0b49b8;text-decoration:underline;text-underline-offset:3px;padding:8px;font-size:15px}'+
    '.vxpay .rk{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;padding:12px 0;border:solid #e5e7eb;border-width:1px 0}.vxpay .rk b{display:block;font-size:18px;color:#111827}.vxpay .rk span{font-size:14px;color:#4b5563}'+
    '.vxpay button{font:inherit;cursor:pointer}.vxpay .sl{min-height:42px;padding:0 16px;border-radius:10px;border:1.5px solid #c5cddb;background:#fff;color:#111827;font-weight:600;flex:none}'+
    '.vxpay .up{position:relative;display:flex;align-items:center;gap:14px;margin-top:20px;padding:14px;border:2px dashed #8fa6cc;border-radius:12px;background:#f4f7fd;cursor:pointer;color:#111827;font-weight:600}.vxpay .up input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;margin:0}.vxpay .up:focus-within{outline:3px solid #1668e8;outline-offset:2px}.vxpay .up small{display:block;font-weight:400;color:#4b5563;font-size:14px}.vxpay .up img{width:56px;height:76px;object-fit:cover;border-radius:6px;flex:none}.vxpay .up svg{width:34px;height:34px;flex:none;color:#1668e8}'+
    '.vxpay .krm{display:block;width:100%;min-height:52px;margin-top:12px;border:0;border-radius:12px;background:#1668e8;color:#fff;font-weight:700;font-size:16.5px}.vxpay .krm:disabled{background:#d7deea;color:#4b5563;cursor:default}'+
    '.vxpay .er{color:#b42318;font-weight:600}.vxpay .ok{color:#166534;font-weight:600}.vxpay .ct{font-size:13.5px}';
  var rp=function(n){return 'Rp'+Number(n||0).toLocaleString('id-ID')};
  var IK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15.500V4M7.500 8.500 12 4l4.500 4.500M4 15v3.500A1.500 1.500 0 0 0 5.500 20h13a1.500 1.500 0 0 0 1.500-1.500V15"/></svg>';
  function siapkan(file){ // perkecil di HP + sidik berkas asli
    return new Promise(function(ok,gagal){
      if(!file||(file.type&&!/^image\//.test(file.type)))return gagal(new Error('Pilih gambar, misalnya screenshot bukti transfer.'));
      var u=URL.createObjectURL(file),im=new Image();
      im.onerror=function(){URL.revokeObjectURL(u);gagal(new Error('Gambar ini tidak bisa dibaca. Coba screenshot layar bukti transfernya.'))};
      im.onload=function(){URL.revokeObjectURL(u);var w=im.naturalWidth,h=im.naturalHeight;if(Math.min(w,h)<240)return gagal(new Error('Gambarnya terlalu kecil. Unggah bukti transfer yang utuh.'));
        var s=Math.min(1,1600/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
        var out={foto:c.toDataURL('image/jpeg',.86),asli:''};
        if(!(window.crypto&&crypto.subtle))return ok(out);
        file.arrayBuffer().then(function(b){return crypto.subtle.digest('SHA-256',b)}).then(function(d){out.asli=Array.prototype.map.call(new Uint8Array(d),function(n){return ('0'+n.toString(16)).slice(-2)}).join('')}).catch(function(){}).then(function(){ok(out)})};
      im.src=u})}
  function kotak(o){ // o: {harga,id,key,nabung,wa,sukses(j)}
    var bukti=o.nabung||(o.id&&o.key),d=document.createElement('div');d.className='vxpay';
    d.innerHTML=(o.harga?'<div class="hg"><h3>Bayar</h3><b>'+rp(o.harga)+'</b></div>':'<h3>Pembayaran</h3>')+
      '<p>Scan QRIS dari m-banking atau e-wallet apa saja. Bayar dari HP ini? Simpan gambarnya, lalu buka lewat menu scan di aplikasimu.</p>'+
      '<img class="qr" src="'+PAY.qris+'" alt="QRIS a.n. '+PAY.an+'" width="250" height="250"><a class="dl" href="'+PAY.qris+'" download="QRIS-Voltix.png">Simpan gambar QRIS</a>'+
      '<div class="rk"><div><span>Atau transfer ke '+PAY.bank+'</span><b>'+PAY.rek+'</b><span>a.n. '+PAY.an+'</span></div><button type="button" class="sl">Salin</button></div>'+
      (bukti?'<label class="up"><span class="gb">'+IK+'</span><span class="tk">Unggah bukti transfer<small>Screenshot atau foto struknya</small></span><input type="file" accept="image/*"></label><button type="button" class="krm" disabled>'+(o.nabung?'Kirim bukti dan buka aplikasi':'Kirim bukti dan aktifkan')+'</button><p class="ps" role="status" aria-live="polite"></p><p class="ct">Pesanan langsung aktif setelah bukti terkirim. Voltix tetap mencocokkan tiap bukti, dan pesanan dinonaktifkan kalau pembayarannya tidak ada.</p>':'<p>Setelah bayar, kirim bukti lewat WhatsApp di bawah.</p>');
    var s=d.querySelector('.sl');s.addEventListener('click',function(){var ok=function(){s.textContent='Tersalin';setTimeout(function(){s.textContent='Salin'},1800)};if(navigator.clipboard)navigator.clipboard.writeText(PAY.rek).then(ok,function(){});});
    if(!bukti)return d;
    var inp=d.querySelector('input'),k=d.querySelector('.krm'),ps=d.querySelector('.ps'),tk=d.querySelector('.tk'),siap=null,awal=k.textContent;
    var pesan=function(t,c){ps.textContent=t||'';ps.className='ps '+(c||'')};
    inp.addEventListener('change',function(){var f=inp.files&&inp.files[0];if(!f)return;siap=null;k.disabled=true;pesan('Menyiapkan gambar…');
      siapkan(f).then(function(x){siap=x;var g=document.createElement('img');g.alt='';g.src=x.foto;var b=d.querySelector('.gb');b.textContent='';b.appendChild(g);tk.innerHTML='Bukti siap dikirim<small>Ketuk untuk mengganti gambar</small>';k.disabled=false;pesan('')},function(e){pesan(e.message,'er')})});
    k.addEventListener('click',function(){if(!siap)return;k.disabled=inp.disabled=true;k.textContent='Mengirim…';pesan('');
      fetch('/api/undangan'+(o.nabung?'?nabung=1':''),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'bukti',id:o.id,key:o.key,foto:siap.foto,asli:siap.asli})})
        .then(function(r){return r.json().catch(function(){return {error:'Server sedang sibuk. Coba lagi sebentar.'}})}).then(function(j){if(j.error)throw new Error(j.error);
          var aktif=(j.akun?j.akun.status:j.status)==='lunas';
          if(!aktif){k.textContent='Bukti terkirim';pesan('Bukti barumu sudah masuk dan sedang dicek. Pesanan aktif setelah cocok.','ok');return}
          k.textContent='Aktif';pesan('Pembayaran diterima. Membuka pesananmu…','ok');o.sukses(j)})
        .catch(function(e){k.disabled=inp.disabled=false;k.textContent=awal;pesan(e instanceof TypeError?'Tidak ada internet. Coba lagi setelah tersambung.':e.message,'er')})});
    return d;
  }
  var gy=false;function gaya(){if(gy)return;gy=true;var s=document.createElement('style');s.textContent=css;document.head.appendChild(s)}
  window.VXBAYAR={pasang:function(el,o){gaya();el.textContent='';el.appendChild(kotak(o))},rp:rp};
  function init(){
    ['payBtn','pay'].some(function(id){
      var t=document.getElementById(id);if(!t||t.tagName!=='A')return false;gaya();
      var d=null,tanda='',sync=function(){var a=t.dataset,k=[a.id,a.key,a.harga,a.nabung].join('|');
        if(!d||k!==tanda){tanda=k;var n=kotak({harga:+a.harga||0,id:a.id,key:a.key,nabung:!!a.nabung,sukses:function(j){if(a.nabung)document.dispatchEvent(new CustomEvent('vxbayar',{detail:j}));else location.href='/undangan-digital/pesan?id='+encodeURIComponent(a.id)+'&key='+encodeURIComponent(a.key)}});if(d)d.replaceWith(n);else t.parentNode.insertBefore(n,t);d=n;if(a.nabung||(a.id&&a.key))t.style.display='none'}
        d.hidden=t.hidden};
      sync();new MutationObserver(sync).observe(t,{attributes:true,attributeFilter:['hidden','data-id','data-key','data-harga']});return true;
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
