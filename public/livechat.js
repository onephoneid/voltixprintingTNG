/*
 * Live Chat Voltix (Tawk.to — gratis)
 * ------------------------------------
 * CARA AKTIFKAN:
 * 1. Daftar gratis di https://www.tawk.to lalu buat "Property" (nama: Voltix Printing).
 * 2. Buka Administration > Chat Widget. Di kode widget ada link seperti:
 *      https://embed.tawk.to/6xxxxxxxxxxxxxxxxxxxxxxx/1abcdefgh
 *    Bagian pertama = PROPERTY ID, bagian kedua = WIDGET ID.
 * 3. Isi dua nilai di bawah, simpan, push ke GitHub. Vercel otomatis deploy.
 * Selama PROPERTY ID masih kosong, file ini tidak melakukan apa-apa.
 */
(function () {
  var TAWK_PROPERTY_ID = '6b20f58f2e96fc4410a83d2a';
  var TAWK_WIDGET_ID = '1k9sbuet4';

  if (!TAWK_PROPERTY_ID || window.Tawk_API) return;

  // Halaman utama punya bubble "Volti" sendiri: live chat dibuka dari kartu itu.
  var vxCard = document.getElementById('vx-chat-card');
  var useOwnButton = !!vxCard;

  var api = (window.Tawk_API = window.Tawk_API || {});
  window.Tawk_LoadStart = new Date();

  if (!useOwnButton) {
    // Halaman lain: bubble Tawk tampil di atas tombol WhatsApp agar tidak menumpuk.
    api.customStyle = {
      visibility: {
        desktop: { position: 'br', xOffset: 28, yOffset: 100 },
        mobile: { position: 'br', xOffset: 14, yOffset: 90 }
      }
    };
  }

  var ready = false;
  api.onLoad = function () {
    ready = true;
    if (useOwnButton) api.hideWidget();
  };
  api.onChatMinimized = function () {
    if (useOwnButton) api.hideWidget();
  };

  if (useOwnButton) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vx-livechat-btn';
    btn.textContent = '💬 Chat Langsung di Website';
    btn.style.cssText =
      'display:block;width:100%;margin:0 0 8px;padding:10px;border:0;border-radius:999px;' +
      'background:#111;color:#fff;font-weight:700;font-size:14px;cursor:pointer;font-family:inherit';
    btn.addEventListener('click', function () {
      if (!ready) {
        btn.textContent = 'Menyambungkan…';
        var t = setInterval(function () {
          if (ready) { clearInterval(t); btn.textContent = '💬 Chat Langsung di Website'; open(); }
        }, 300);
        setTimeout(function () { clearInterval(t); btn.textContent = '💬 Chat Langsung di Website'; }, 10000);
        return;
      }
      open();
    });
    var wa = vxCard.querySelector('a[href*="wa.me"]');
    if (wa) {
      wa.textContent = 'Chat via WhatsApp';
      wa.parentNode.insertBefore(btn, wa);
    } else {
      vxCard.appendChild(btn);
    }
  }

  function open() {
    var x = vxCard && vxCard.querySelector('.vx-chat-x');
    if (x) x.click(); // tutup kartu Volti
    api.showWidget();
    api.maximize();
  }

  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://embed.tawk.to/' + TAWK_PROPERTY_ID + '/' + TAWK_WIDGET_ID;
  s.charset = 'UTF-8';
  s.setAttribute('crossorigin', '*');
  document.head.appendChild(s);
})();
