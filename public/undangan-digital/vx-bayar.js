/* Info pembayaran Voltix: QRIS + rekening BCA. Ubah data di sini saja, berlaku di semua halaman undangan digital. */
(function(){
  var PAY={qris:'/assets/pembayaran/qris-bca.svg',bank:'BCA',rek:'7655090851',an:'Rifki Kurniawan'};
  var css='.vxpay{border:1px solid #e5e7eb;border-radius:16px;padding:16px;margin:14px 0;background:#fff;color:#1f2937;text-align:center;font-size:15px;line-height:1.5}'+
    '.vxpay h3{margin:0 0 4px;font-size:17px;color:#111827}.vxpay p{margin:4px 0;color:#6b7280;font-size:14px}'+
    '.vxpay img{display:block;width:min(240px,70vw);height:auto;margin:10px auto;border:1px solid #e5e7eb;border-radius:12px;padding:8px;background:#fff}'+
    '.vxpay .rk{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 12px;margin-top:10px;padding-top:10px;border-top:1px dashed #e5e7eb}'+
    '.vxpay .rk b{font-size:19px;letter-spacing:.03em;color:#111827;white-space:nowrap}.vxpay .rk span{color:#6b7280;font-size:14px;width:100%}'+
    '.vxpay button{min-height:40px;padding:0 16px;border-radius:999px;border:1px solid #e5e7eb;background:#f3f4f6;font:inherit;font-weight:600;cursor:pointer}'+
    '.vxpay .dl{display:inline-block;margin-top:2px;font-size:13px;color:#1668e8}';
  function box(){
    var d=document.createElement('div');d.className='vxpay';
    d.innerHTML='<h3>Pembayaran</h3><p>Scan QRIS dengan m-banking atau e-wallet apa saja</p>'+
      '<img src="'+PAY.qris+'" alt="QRIS pembayaran a.n. '+PAY.an+'" width="240" height="240" loading="lazy">'+
      '<a class="dl" href="'+PAY.qris+'" download="QRIS-Voltix.svg">Simpan gambar QRIS</a>'+
      '<div class="rk"><span>Atau transfer manual ke</span><b>'+PAY.bank+' '+PAY.rek+'</b><button type="button">Salin</button><span>a.n. '+PAY.an+'</span></div>'+
      '<p>Jika QRIS tidak bisa discan, pakai transfer rekening. Setelah bayar, kirim bukti lewat WhatsApp di bawah.</p>';
    var b=d.querySelector('button');
    b.addEventListener('click',function(){var done=function(){b.textContent='Tersalin ✓';setTimeout(function(){b.textContent='Salin'},1800)};
      if(navigator.clipboard)navigator.clipboard.writeText(PAY.rek).then(done,function(){b.textContent=PAY.rek});else b.textContent=PAY.rek;});
    return d;
  }
  function init(){
    var s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
    ['payBtn','pay'].some(function(id){
      var t=document.getElementById(id);if(!t||t.tagName!=='A')return false;
      var d=box();t.parentNode.insertBefore(d,t);
      var sync=function(){d.hidden=t.hidden};sync();
      new MutationObserver(sync).observe(t,{attributes:true,attributeFilter:['hidden']});
      return true;
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
