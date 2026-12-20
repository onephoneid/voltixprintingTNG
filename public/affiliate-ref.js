// Program Affiliate Voltix — pelacak link referral.
// 1. Pengunjung datang lewat ?ref=KODE (atau /a/KODE) → kode disimpan di browser selama masa berlaku.
// 2. Saat pengunjung menekan tombol WhatsApp Voltix, "Kode affiliate: KODE" ditambahkan ke pesan
//    dan order dicatat (status menunggu) untuk affiliate tersebut.
(function(){
  var KEY='vx_ref',WA='6283893793285',API='/api/affiliate';
  function store(){try{return window.localStorage;}catch(e){return null;}}
  function post(data){
    try{
      var body=JSON.stringify(data);
      if(navigator.sendBeacon&&navigator.sendBeacon(API,new Blob([body],{type:'text/plain'})))return;
      fetch(API,{method:'POST',body:body,headers:{'content-type':'text/plain'},keepalive:true}).catch(function(){});
    }catch(e){}
  }
  function current(){
    var s=store();if(!s)return '';
    try{var r=JSON.parse(s.getItem(KEY)||'null');if(r&&r.kode&&r.exp>Date.now())return r.kode;s.removeItem(KEY);}catch(e){}
    return '';
  }
  // Tangkap ?ref=
  var ref='';
  try{ref=(new URLSearchParams(location.search).get('ref')||'').toUpperCase().replace(/[^A-Z0-9]/g,'');}catch(e){}
  if(/^[A-Z0-9]{3,12}$/.test(ref)){
    var s=store(); // kode terbaru menggantikan kode lama (last click)
    fetch(API+'?cek='+ref).then(function(r){return r.json();}).then(function(d){
      if(!d||!d.aktif)return;
      fetch(API+'?settings=1').then(function(r){return r.json();}).catch(function(){return {};}).then(function(x){
        var hari=(x&&x.settings&&x.settings.hari)||30;
        if(s)try{s.setItem(KEY,JSON.stringify({kode:ref,exp:Date.now()+hari*864e5}));}catch(e){}
        // Hitung klik sekali per browser per hari per kode
        var ck='vx_ref_klik_'+ref,today=new Date().toDateString();
        if(!s||s.getItem(ck)!==today){post({action:'klik',kode:ref});if(s)try{s.setItem(ck,today);}catch(e){}}
      });
    }).catch(function(){});
    // Rapikan alamat agar ?ref= tidak ikut tersebar saat link disalin pelanggan
    try{var u=new URL(location.href);u.searchParams.delete('ref');history.replaceState(history.state,'',u.pathname+u.search+u.hash);}catch(e){}
  }
  window.VoltixAffiliate={kode:current};
  // Tempel kode ke pesan WhatsApp Voltix
  document.addEventListener('click',function(ev){
    var a=ev.target&&ev.target.closest&&ev.target.closest('a[href*="wa.me/'+WA+'"]');
    if(!a)return;
    var kode=current();if(!kode)return;
    try{
      var u=new URL(a.href),t=u.searchParams.get('text')||'';
      if(!/Kode affiliate:/i.test(t)){t=(t?t+'\n\n':'')+'Kode affiliate: '+kode;u.searchParams.set('text',t);a.href=u.toString();}
      post({action:'lead',kode:kode,text:t.slice(0,2500),page:location.pathname});
    }catch(e){}
  },true);
})();
