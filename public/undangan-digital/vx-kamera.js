/* Undangan yang berubah sendiri: kartu + tombol Kamera Tamu mengikuti babak acara. Dipanggil halaman undangan: VXKAM(jawaban /api/undangan). */
window.VXKAM=function(x){
  var k=x&&x.kamera;if(!k||document.getElementById('vxkam'))return;
  var to=new URLSearchParams(location.search).get('to'),u='/foto/'+(x.slug||x.id)+(to?'?to='+encodeURIComponent(to):'');
  var w=function(ms){return new Date(ms).toLocaleString('id-ID',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'})+' WIB'};
  var T={tunggu:['Nanti, kamu fotografernya','Di hari acara, undangan ini berubah jadi kamera. Jepret momen dari sudutmu, lalu semua foto tamu terbuka bersama.','Lihat misi foto'],
    kamera:['Kamera tamu sudah terbuka','Ambil foto dari HP-mu tanpa pasang aplikasi. Semua jepretan masuk ke satu album.','Buka kamera'],
    cuci:['Foto sedang dicuci','Terima kasih sudah datang. Album terbuka '+(k.terbit?w(k.terbit):'sebentar lagi')+'.','Lihat hitung mundur'],
    album:['Album sudah terbuka','Lihat acara ini dari mata semua tamu.','Buka album']}[k.fase];if(!T)return;
  var s=document.createElement('style');
  s.textContent='#vxkam{margin:26px 18px;padding:26px 20px;border-radius:24px;background:#0f1d3c;color:#fff;text-align:center;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;position:relative;z-index:2}'+
    '#vxkam b{display:block;font-size:21px;line-height:1.2;font-weight:800}#vxkam p{margin:8px 0 18px;font-size:15px;line-height:1.55;color:#c3d0ea}'+
    '#vxkam a,#vxkamP{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 24px;border-radius:14px;background:#f5b700;color:#241a00;font-weight:800;font-size:16px;text-decoration:none}'+
    '#vxkamP{position:fixed;z-index:9000;left:50%;top:calc(12px + env(safe-area-inset-top));transform:translateX(-50%);white-space:nowrap;border-radius:99px;min-height:46px;font-family:Inter,system-ui,sans-serif;box-shadow:0 10px 28px -8px rgba(0,0,0,.6)}';
  document.head.appendChild(s);
  var c=document.createElement('section');c.id='vxkam';c.innerHTML='<b></b><p></p><a></a>';c.children[0].textContent=T[0];c.children[1].textContent=T[1];c.children[2].textContent=T[2];c.children[2].href=u;
  var f=document.getElementById('foot');if(f)f.parentNode.insertBefore(c,f);else document.body.appendChild(c);
  if(k.fase==='kamera'||k.fase==='album'){var p=document.createElement('a');p.id='vxkamP';p.href=u;p.textContent=T[2];if(document.getElementById('vxown'))p.style.top='calc(58px + env(safe-area-inset-top))';document.body.appendChild(p)}
};
