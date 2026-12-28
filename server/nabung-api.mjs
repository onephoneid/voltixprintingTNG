// API aplikasi Nabung Nikah (lewat /api/undangan?nabung=1, karena paket Vercel dibatasi 12 fungsi): daftar, masuk (WA + PIN), simpan tabungan, dan halaman pesanan admin.
import * as N from './nabung-store.mjs';
import {isAuthed} from './admin-store.mjs';
import {gambarBukti} from './bukti.mjs';

const json = (data, status = 200, extra = {}) => Response.json(data, {status, headers: {'Cache-Control': 'no-store', ...extra}});
const hits = new Map();
function limited(ip, jenis, maks) {
  const k = jenis + '|' + ip, h = hits.get(k) || {n: 0, t: Date.now()};
  if (Date.now() - h.t > 36e5) { h.n = 0; h.t = Date.now(); }
  h.n++; hits.set(k, h); return h.n > maks;
}
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (!N.siap()) return json({error: 'Penyimpanan belum siap. Hubungi admin Voltix.'}, 503);
    try {
      if (request.method === 'GET') {
        if (url.searchParams.get('list') === '1') {
          if (!(await isAuthed(request))) return json({error: 'Silakan masuk sebagai admin.'}, 401);
          return json({items: await N.semua(), harga: N.HARGA});
        }
        if (url.searchParams.get('bukti')) {
          if (!(await isAuthed(request))) return json({error: 'Silakan masuk sebagai admin.'}, 401);
          return gambarBukti(await N.letakBukti(url.searchParams.get('bukti')));
        }
        const s = await N.masukDariKue(request);
        return s ? json(N.keluaran(s.rec)) : json({error: 'Silakan masuk.'}, 401);
      }
      if (request.method !== 'POST') return new Response(null, {status: 405, headers: {Allow: 'GET, POST'}});
      const origin = request.headers.get('origin');
      if (origin && origin !== url.origin) return json({error: 'Permintaan tidak diizinkan.'}, 403);
      const raw = await request.text();
      if (raw.length > (raw.startsWith('{"action":"bukti"') ? 4.2e6 : 6e5)) return json({error: 'Data terlalu besar.'}, 413);
      let b; try { b = JSON.parse(raw || '{}') || {}; } catch { return json({error: 'Data tidak valid.'}, 400); }
      const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';

      if (b.action === 'status' || b.action === 'reset-pin') {
        if (!(await isAuthed(request))) return json({error: 'Silakan masuk sebagai admin.'}, 401);
        return b.action === 'status' ? json({ok: true, ...(await N.setStatus(b.id, b.status))}) : json({ok: true, pin: await N.resetPin(b.id)});
      }
      if (b.action === 'daftar' || b.action === 'masuk') {
        if (limited(ip, b.action, b.action === 'daftar' ? 10 : 40)) return json({error: 'Terlalu sering. Coba lagi nanti.'}, 429);
        const r = await N[b.action](b);
        return json({ok: true, ...N.keluaran(r.rec)}, 200, {'Set-Cookie': N.kue(r.id, r.token)});
      }
      const s = await N.masukDariKue(request);
      if (b.action === 'keluar') { if (s) await N.keluar(s); return json({ok: true}, 200, {'Set-Cookie': N.hapusKue()}); }
      if (!s) return json({error: 'Silakan masuk lagi.'}, 401);
      if (b.action === 'simpan') { if (limited(ip, 'simpan', 600)) return json({error: 'Terlalu sering. Coba lagi nanti.'}, 429); return json({ok: true, ...N.keluaran(await N.simpanData(s, b.data))}); }
      if (b.action === 'bukti') { if (limited(ip, 'bukti', 12)) return json({error: 'Terlalu sering mencoba. Coba lagi satu jam lagi.'}, 429); return json({ok: true, ...N.keluaran(await N.terimaBukti(s, b.foto, b.asli))}); }
      if (b.action === 'ganti-pin') { await N.gantiPin(s, b.lama, String(b.baru || '')); return json({ok: true}); }
      return json({error: 'Aksi tidak dikenal.'}, 400);
    } catch (e) {
      if (e instanceof N.Salah) return json({error: e.message}, e.status);
      console.error('nabung', e && e.message); return json({error: 'Sedang ada gangguan. Coba lagi sebentar.'}, 500);
    }
  }
};
