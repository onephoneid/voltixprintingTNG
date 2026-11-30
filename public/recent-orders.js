// Pop-up "baru dipesan" di pojok kiri bawah.
// Data asli dari /api/recent-orders (hanya jenis produk + ukuran + hari).
(function () {
  'use strict';
  var FIRST_DELAY = 7000, SHOW_FOR = 6000, GAP_MIN = 12000, GAP_MAX = 20000, MAX_SHOWN = 6;
  var KEY = 'vx-recent-off';

  function off() { try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function setOff() { try { sessionStorage.setItem(KEY, '1'); } catch (e) {} }
  if (off()) return;

  var items = [], idx = 0, shown = 0, timer = null, card, textEl, whenEl;

  function build() {
    card = document.createElement('aside');
    card.className = 'vx-recent';
    card.setAttribute('role', 'status');
    card.setAttribute('aria-live', 'polite');
    card.hidden = true;
    card.innerHTML =
      '<span class="vx-recent-icon" aria-hidden="true">⚡</span>' +
      '<div class="vx-recent-body">' +
        '<small>Baru dipesan</small>' +
        '<strong class="vx-recent-product"></strong>' +
        '<span class="vx-recent-meta"><span class="vx-recent-when"></span> · pesanan asli</span>' +
        '<a href="?pesan=1" data-order-open aria-haspopup="dialog" aria-controls="order-dialog">Pesan juga →</a>' +
      '</div>' +
      '<button type="button" class="vx-recent-x" aria-label="Tutup notifikasi pesanan">✕</button>';
    document.body.appendChild(card);
    textEl = card.querySelector('.vx-recent-product');
    whenEl = card.querySelector('.vx-recent-when');
    card.querySelector('.vx-recent-x').addEventListener('click', function () {
      setOff(); hide(); clearTimeout(timer);
    });
    card.querySelector('a').addEventListener('click', hide);
  }

  function busy() {
    var dlg = document.getElementById('order-dialog');
    return document.hidden || (dlg && dlg.open);
  }

  function hide() {
    if (!card) return;
    card.classList.remove('is-in');
    setTimeout(function () { card.hidden = true; }, 350);
  }

  function next() {
    if (off() || shown >= MAX_SHOWN || !items.length) return;
    if (busy()) { timer = setTimeout(next, 5000); return; }
    var it = items[idx % items.length]; idx++; shown++;
    textEl.textContent = it.produk;
    whenEl.textContent = it.waktu;
    card.hidden = false;
    requestAnimationFrame(function () { card.classList.add('is-in'); });
    timer = setTimeout(function () {
      hide();
      timer = setTimeout(next, GAP_MIN + Math.random() * (GAP_MAX - GAP_MIN));
    }, SHOW_FOR);
  }

  function start() {
    fetch('/api/recent-orders', {headers: {accept: 'application/json'}})
      .then(function (r) { return r.ok ? r.json() : {items: []}; })
      .then(function (data) {
        items = (data && Array.isArray(data.items) ? data.items : []).filter(function (x) {
          return x && typeof x.produk === 'string' && typeof x.waktu === 'string';
        });
        if (!items.length) return;
        build();
        timer = setTimeout(next, FIRST_DELAY);
      })
      .catch(function () {});
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
