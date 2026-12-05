// Kirim notifikasi ke Kantor AI Voltix (Telegram) saat pengunjung menekan tombol WhatsApp.
// Tidak mengganggu WhatsApp: dikirim di latar belakang lewat sendBeacon.
(function(){
  var URL_NOTIF='https://voltix-ai-office.vercel.app/api/telegram/order';
  var WA='6283893793285';
  function send(data){
    try{
      var body=JSON.stringify(data);
      if(navigator.sendBeacon&&navigator.sendBeacon(URL_NOTIF,new Blob([body],{type:'text/plain'})))return;
      fetch(URL_NOTIF,{method:'POST',body:body,headers:{'content-type':'text/plain'},keepalive:true,mode:'cors'}).catch(function(){});
    }catch(e){}
  }
  document.addEventListener('click',function(ev){
    var a=ev.target&&ev.target.closest&&ev.target.closest('a[href*="wa.me/'+WA+'"]');
    if(!a)return;
    var text='';
    try{text=new URL(a.href).searchParams.get('text')||'';}catch(e){}
    send({text:text.slice(0,2500),label:(a.getAttribute('aria-label')||a.textContent||'').replace(/\s+/g,' ').trim().slice(0,120),page:location.pathname+location.search});
  },true);
})();
