// API Kamera Tamu: tamu memotret saat acara, album terbuka bersama setelahnya. Aturan babak: server/kamera-fase.mjs
import {storageReady} from '../server/undangan-store.mjs';
import {untukTamu, untukPemilik, atur, kirim, hapus, bacaFoto, jenisFile, pasangSampul, kosongkan} from '../server/kamera-store.mjs';

const json = (data, status = 200, cache = 'no-store') => Response.json(data, {status, headers: {'Cache-Control': cache}});
const hits = new Map();
// Tamu satu acara sering memakai satu Wi-Fi (satu IP), jadi batas per IP dibuat longgar.
function limited(ip, max) {
  const h = hits.get(ip) || {n: 0, t: Date.now()};
  if (Date.now() - h.t > 36e5) { h.n = 0; h.t = Date.now(); }
  h.n++; hits.set(ip, h);
  return h.n > max;
}
export default {
  async fetch(request) {
    const url = new URL(request.url), q = url.searchParams;
    if (!storageReady()) return json({error: 'Penyimpanan belum siap. Hubungi admin Voltix.'}, 503);
    if (request.method === 'GET') {
      if (q.get('f')) {
        const r = await bacaFoto(q.get('f'));
        if (!r) return new Response('Tidak ditemukan', {status: 404});
        return new Response(r.stream, {headers: {'Content-Type': jenisFile(q.get('f')), 'X-Content-Type-Options': 'nosniff',
          'X-Robots-Tag': 'noindex', 'Cache-Control': 'public, max-age=3600, s-maxage=86400'}});
      }
      try {
        if (q.get('key')) { const r = await untukPemilik(q.get('id'), q.get('key')); return r ? json(r) : json({error: 'Link pemilik tidak valid.'}, 404); }
        const r = await untukTamu(q.get('id'));
        return r ? json(r, 200, 'public, max-age=0, s-maxage=15') : json({error: 'Kamera tidak aktif di undangan ini.'}, 404);
      } catch (e) { return json({error: 'Album belum bisa dimuat. Coba lagi sebentar.'}, 500); }
    }
    if (request.method !== 'POST') return new Response(null, {status: 405, headers: {Allow: 'GET, POST'}});
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return json({error: 'Permintaan tidak diizinkan.'}, 403);
    const raw = await request.text();
    if (raw.length > 1.3 * 1024 * 1024) return json({error: 'Foto terlalu besar.'}, 413);
    let b; try { b = JSON.parse(raw || '{}') || {}; } catch { return json({error: 'Data tidak valid.'}, 400); }
    const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
    if (limited(ip, 400)) return json({error: 'Terlalu sering. Coba lagi nanti.'}, 429);
    try {
      if (b.action === 'foto') return json({ok: true, ...(await kirim(b))});
      if (b.action === 'atur') return json({ok: true, ...(await atur(b.id, b.key, b.atur || {}))});
      if (b.action === 'sampul') return json({ok: true, ...(await pasangSampul(b.id, b.key, b.foto || ''))});
      if (b.action === 'kosongkan') return json({ok: true, ...(await kosongkan(b.id, b.key))});
      if (b.action === 'hapus') { await hapus(b.id, b.key, b.path); return json({ok: true}); }
    } catch (e) { return json({error: e instanceof Error ? e.message : 'Gagal. Coba lagi.'}, 400); }
    return json({error: 'Aksi tidak dikenal.'}, 400);
  }
};
