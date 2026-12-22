/* "Tanya Volti": chat AI di kartu Volti beranda. Tombol hanya muncul kalau server sudah punya GEMINI_API_KEY. */
(function () {
  var card = document.getElementById('vx-chat-card'), buka = document.querySelector('.vx-chat-btn');
  if (!card || !buka) return;
  var WA = 'https://wa.me/6283893793285?text=' + encodeURIComponent('Halo Voltix Printing, saya mau konsultasi cetak.');
  var pesan = [], sibuk = false, dicek = false, log, form, input, saran;

  buka.addEventListener('click', cek);
  function cek() {
    if (dicek) return; dicek = true;
    fetch('/api/recent-orders?volti=1').then(function (r) { return r.json(); })
      .then(function (d) { if (d.aktif) pasang(); }).catch(function () { dicek = false; });
  }
  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks) e.textContent = teks; return e; }

  function pasang() {
    var b = el('button', 'vai-buka', 'Tanya Volti (AI)'); b.type = 'button';
    card.querySelector('p').after(b);
    b.addEventListener('click', function () { b.remove(); mulai(); });
  }
  function mulai() {
    card.classList.add('vai-on');
    card.querySelector('p').hidden = true;
    var wrap = el('div', 'vai');
    log = el('div', 'vai-log'); log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite');
    saran = el('div', 'vai-saran');
    ['Bisa pakai desain sendiri?', 'Bedanya paket undangan digital?', 'Cara pesannya gimana?'].forEach(function (t) {
      var c = el('button', '', t); c.type = 'button'; c.addEventListener('click', function () { kirim(t); }); saran.append(c);
    });
    form = el('form', 'vai-form');
    input = el('input'); input.maxLength = 500; input.placeholder = 'Tulis pertanyaan…'; input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Pertanyaan untuk Volti');
    form.append(input, el('button', '', 'Kirim'));
    form.addEventListener('submit', function (e) { e.preventDefault(); kirim(input.value); });
    wrap.append(log, saran, form, el('small', 'vai-info', 'Dijawab AI (Google Gemini), bisa keliru. Harga akhir dari admin. Jangan tulis data pribadi.'));
    card.querySelector('.vx-chat-head').after(wrap);
    tulis('volti', 'Hai Kak! Mau cetak apa hari ini?');
    input.focus();
  }
  // Teks AI selalu dipasang sebagai teks biasa; hanya halaman Voltix dan nomor WA admin yang jadi link.
  function tulis(dari, teks) {
    var g = el('div', 'vai-p vai-' + dari), re = /(\/(?:produk|template|undangan-digital|kamera-tamu|sheet-book|affiliate|\?pesan=1|#pembayaran|#pengiriman)(?![\w-])|0838-9379-3285)/g;
    if (dari !== 'volti') g.textContent = teks;
    else teks.split(re).forEach(function (s, i) {
      if (i % 2 === 0) return g.append(s);
      var a = el('a', '', s); a.href = s[0] === '/' ? s : WA;
      if (s[0] !== '/') { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      g.append(a);
    });
    log.append(g); log.scrollTop = log.scrollHeight; return g;
  }
  function kirim(t) {
    t = String(t || '').trim(); if (!t || sibuk) return;
    sibuk = true; input.value = ''; saran.hidden = true;
    tulis('kakak', t); pesan.push({dari: 'kakak', teks: t});
    var tunggu = tulis('volti', 'Volti mengetik…');
    fetch('/api/recent-orders?volti=1', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({pesan: pesan.slice(-9)})})
      .then(function (r) { return r.json(); })
      .then(function (d) {
        tunggu.remove();
        if (d.teks) { pesan.push({dari: 'volti', teks: d.teks}); tulis('volti', d.teks); }
        else { pesan.pop(); tulis('volti', d.error || 'Volti sedang tidak bisa menjawab. Chat admin di 0838-9379-3285 ya, Kak.'); }
      })
      .catch(function () { tunggu.remove(); pesan.pop(); tulis('volti', 'Koneksinya terputus. Coba lagi, atau chat admin di 0838-9379-3285.'); })
      .finally(function () { sibuk = false; input.focus(); });
  }
})();
