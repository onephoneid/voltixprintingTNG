// QR dinamis Google Review Card.
//   GET /r/<id>            -> diteruskan ke link ulasan; kalau QR masih kosong -> halaman aktivasi
//   GET /r/<id>?ubah=1     -> halaman ganti link (pakai PIN)
//   GET /api/qr?info=1&id= -> status QR (untuk halaman aktivasi)
//   GET /api/qr?list=1     -> daftar semua QR (admin)
//   POST {action: aktifkan|ubah}               -> pemilik
//   POST {action: buat|atur} (login admin)      -> admin
import {storageReady} from '../server/undangan-store.mjs';
import {isAuthed} from '../server/admin-store.mjs';
import {validId, info, scan, activate, change, createBatch, listAll, adminSet} from '../server/qr-store.mjs';

const json = (data, status = 200) => Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});
const go = (loc, status = 302) => new Response(null, {status, headers: {Location: loc, 'Cache-Control': 'no-store'}});
const ipOf = r => (r.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
const hits = new Map();
function limited(ip, kind, max, ms) {
  const k = kind + '|' + ip, h = hits.get(k) || {n: 0, t: Date.now()};
  if (Date.now() - h.t > ms) { h.n = 0; h.t = Date.now(); }
  h.n++; hits.set(k, h);
  return h.n > max;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (!storageReady()) return json({error: 'Penyimpanan belum siap. Hubungi admin Voltix.'}, 503);
    const id = String(url.searchParams.get('id') || '').toLowerCase();

    try {
      if (request.method === 'GET') {
        if (url.searchParams.get('list') === '1') {
          if (!(await isAuthed(request))) return json({error: 'Silakan masuk sebagai admin.'}, 401);
          return json({items: await listAll()});
        }
        if (url.searchParams.get('info') === '1') {
          const r = validId(id) && await info(id);
          return r ? json(r) : json({error: 'QR tidak dikenal.'}, 404);
        }
        // scan dari QR
        if (!validId(id)) return go('/qr-aktif/?salah=1');
        if (url.searchParams.get('ubah') === '1') return go('/qr-aktif/?id=' + id + '&ubah=1');
        const r = await scan(id);
        if (!r) return go('/qr-aktif/?salah=1');
        return r.url ? go(r.url) : go('/qr-aktif/?id=' + id);
      }

      if (request.method !== 'POST') return new Response(null, {status: 405, headers: {Allow: 'GET, POST'}});
      const origin = request.headers.get('origin');
      if (origin && origin !== url.origin) return json({error: 'Permintaan tidak diizinkan.'}, 403);
      const raw = await request.text();
      if (raw.length > 20000) return json({error: 'Data terlalu besar.'}, 413);
      let b; try { b = JSON.parse(raw || '{}'); } catch { return json({error: 'Data tidak valid.'}, 400); }
      const ip = ipOf(request);
      const bid = String(b.id || '').toLowerCase();

      if (b.action === 'aktifkan' || b.action === 'ubah') {
        if (limited(ip, 'qr-pin', 10, 15 * 60 * 1000)) return json({error: 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.'}, 429);
        if (!validId(bid)) return json({error: 'QR tidak dikenal.'}, 404);
        const r = b.action === 'aktifkan' ? await activate(bid, b.url, b.pin) : await change(bid, b.url, b.pin);
        return json({ok: true, ...r});
      }

      if (!(await isAuthed(request))) return json({error: 'Silakan masuk sebagai admin.'}, 401);
      if (b.action === 'buat') return json({ok: true, items: await createBatch(b.jumlah, b.label)});
      if (b.action === 'atur') {
        if (!validId(bid)) return json({error: 'QR tidak dikenal.'}, 404);
        return json({ok: true, item: await adminSet(bid, {url: b.url, label: b.label, reset: !!b.reset})});
      }
      return json({error: 'Aksi tidak dikenal.'}, 400);
    } catch (e) {
      return json({error: e instanceof Error ? e.message : 'Terjadi kesalahan.'}, e && e.status || 500);
    }
  }
};
