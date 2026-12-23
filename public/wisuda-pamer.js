// Etalase banner di beranda (wisuda & ulang tahun): 3 kolom yang bergulir pelan dan berganti tiap kunjungan.
// Tiap etalase: <section class="wp" data-wp-cat="wisuda" data-wp-thumb="/assets/wisuda/thumb/">
(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PER_COL = 10, COLS = 3, SPEED = [62, 74, 68];
  var data = null;

  function num(c) { var m = /\d+/.exec(c || ''); return m ? +m[0] : 0; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }
  function load() {
    if (!data) data = fetch('/templates.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { return d && d.templates || []; }).catch(function () { return []; });
    return data;
  }

  function setup(root) {
    var cat = root.getAttribute('data-wp-cat'), thumb = root.getAttribute('data-wp-thumb');
    var stage = root.querySelector('.wp-stage'), now = root.querySelector('.wp-now'), countEl = root.querySelector('[data-wp-count]');
    var label = root.getAttribute('data-wp-label') || 'banner';

    function build(list) {
      if (countEl) countEl.textContent = list.length + '+';
      // Yang terbaru selalu ikut tampil, sisanya diacak supaya tiap kunjungan beda.
      var sorted = list.slice().sort(function (a, b) { return num(b.code) - num(a.code); });
      var total = Math.min(PER_COL * COLS, sorted.length), nFresh = Math.min(16, total);
      var pick = shuffle(sorted.slice(0, nFresh).concat(shuffle(sorted.slice(nFresh)).slice(0, total - nFresh)));
      var per = Math.ceil(pick.length / COLS), html = '';
      for (var c = 0; c < COLS; c++) {
        var cards = '';
        pick.slice(c * per, (c + 1) * per).forEach(function (t) {
          var ratio = (+t.w && +t.h) ? (+t.w + '/' + +t.h) : '3/8';
          cards += '<a class="wp-card" style="aspect-ratio:' + ratio + '" href="/template?k=' + encodeURIComponent(cat) + '&amp;q=' + encodeURIComponent(t.code) + '" data-code="' + esc(t.code) + '" aria-label="Lihat template ' + esc(t.title) + '">' +
            '<img data-src="' + thumb + encodeURIComponent(t.code) + '.webp" alt="' + esc(label + ' ' + t.title) + '" decoding="async"></a>';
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
      if (!now || reduce || !pick.length) return;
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
      load().then(function (all) {
        var list = all.filter(function (t) { return t.category === cat && t.code; });
        if (list.length) build(list); else root.hidden = true;
      });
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
  }

  document.querySelectorAll('.wp[data-wp-cat]').forEach(setup);
})();
