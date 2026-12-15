// Etalase banner wisuda di beranda: 3 kolom yang bergulir pelan dan berganti tiap kunjungan.
(function () {
  'use strict';
  var root = document.getElementById('pamer-wisuda');
  if (!root) return;
  var stage = root.querySelector('.wp-stage');
  var now = root.querySelector('.wp-now');
  var countEl = root.querySelector('[data-wp-count]');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PER_COL = 10, COLS = 3, SPEED = [62, 74, 68];

  function num(c) { var m = /\d+/.exec(c || ''); return m ? +m[0] : 0; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }

  function build(list) {
    if (countEl) countEl.textContent = list.length + '+';
    // Yang terbaru selalu ikut tampil, sisanya diacak supaya tiap kunjungan beda.
    var sorted = list.slice().sort(function (a, b) { return (b.code[0] === 'P') - (a.code[0] === 'P') || num(b.code) - num(a.code); });
    var fresh = sorted.slice(0, 12), rest = shuffle(sorted.slice(12));
    var pick = shuffle(fresh.concat(rest.slice(0, PER_COL * COLS - fresh.length)));
    var html = '';
    for (var c = 0; c < COLS; c++) {
      var items = pick.slice(c * PER_COL, (c + 1) * PER_COL), cards = '';
      items.forEach(function (t) {
        cards += '<a class="wp-card" href="/template?k=wisuda&amp;q=' + encodeURIComponent(t.code) + '" data-code="' + esc(t.code) + '" aria-label="Lihat template ' + esc(t.title) + '">' +
          '<img data-src="/assets/wisuda/thumb/' + encodeURIComponent(t.code) + '.webp" alt="Banner wisuda ' + esc(t.title) + '" width="260" height="693" decoding="async"></a>';
      });
      // Isi digandakan agar putaran -50% tersambung mulus tanpa loncat.
      var dup = cards.replace(/<a class="wp-card"/g, '<a class="wp-card" tabindex="-1" aria-hidden="true"');
      html += '<div class="wp-col"><div class="wp-track" style="--dur:' + SPEED[c] + 's">' + cards + (reduce ? '' : dup) + '</div></div>';
    }
    stage.innerHTML = html;
    stage.querySelectorAll('img').forEach(function (img) {
      img.onload = function () { img.classList.add('is-in'); };
      img.src = img.getAttribute('data-src');
    });
    ticker(pick);
  }

  function ticker(pick) {
    if (!now || reduce) return;
    var i = 0;
    function show() {
      var t = pick[i++ % pick.length];
      now.style.opacity = 0;
      setTimeout(function () { now.innerHTML = 'Pernah kami cetak: <b>' + esc(t.title) + '</b>'; now.style.opacity = 1; }, 400);
    }
    show();
    setInterval(function () { if (!document.hidden && !stage.classList.contains('is-off')) show(); }, 3500);
  }

  function start() {
    fetch('/templates.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      var list = (d && d.templates || []).filter(function (t) { return t.category === 'wisuda' && t.code; });
      if (list.length) build(list); else root.hidden = true;
    }).catch(function () { root.hidden = true; });
  }

  if ('IntersectionObserver' in window) {
    var started = false;
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && !started) { started = true; start(); }
        stage.classList.toggle('is-off', !e.isIntersecting);
      });
    }, {rootMargin: '300px 0px'}).observe(root);
  } else start();
})();
