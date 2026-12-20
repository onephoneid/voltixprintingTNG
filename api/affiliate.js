// Program Affiliate Voltix.
//  GET  /a/<KODE>            -> (rewrite ke ?go=<KODE>) dialihkan ke beranda dengan ?ref=<KODE>
//  GET  ?settings=1          -> persen komisi, minimum pencairan, masa berlaku link (publik)
//  GET  ?cek=<KODE>          -> {aktif:true|false} (publik)
//  GET  ?admin=1             -> semua affiliate + order (admin)
//  POST {action:'daftar'|'masuk'|'klik'|'lead'}                                  (publik)
//  POST {action:'settings'|'order'|'addOrder'|'bayar'|'affiliate'|'hapus'}       (admin)
import * as S from '../server/affiliate-store.mjs';
import * as T from '../server/affiliate-telegram.mjs';
// Login admin dimuat saat aksi admin saja.
const isAuthed = async request => (await import('../server/admin-store.mjs')).isAuthed(request);

const json = (data, status = 200) => Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});
const err = e => e instanceof Error ? e.message : 'Terjadi kesalahan.';

// Batas coba PIN sederhana per kode (per instance server): 8 salah → tunggu 15 menit.
const gagal = new Map();
function terkunci(kode) {
  const g = gagal.get(kode);
  return g && g.n >= 8 && Date.now() - g.t < 15 * 60e3;
}
function catatGagal(kode) {
  const g = gagal.get(kode);
  if (!g || Date.now() - g.t > 15 * 60e3) gagal.set(kode, {n: 1, t: Date.now()}); else g.n++;
}

const chat = async () => { try { return (await S.adminList()).settings.tgChat || ''; } catch { return ''; } };

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const q = url.searchParams;
    if (request.method === 'GET') {
      if (q.has('go')) {
        const k = S.normKode(q.get('go'));
        const dest = S.validKode(k) ? '/?ref=' + k : '/affiliate';
        return new Response(null, {status: 302, headers: {Location: dest, 'Cache-Control': 'no-store'}});
      }
      if (!S.storageReady()) return json({error: 'Penyimpanan Vercel Blob belum terhubung.'}, 503);
      if (q.has('settings')) return json({settings: await S.settings()});
      if (q.has('cek')) return json({aktif: await S.aktif(q.get('cek'))});
      if (q.has('tggrup')) {
        if (!(await isAuthed(request))) return json({error: 'Silakan masuk sebagai admin.'}, 401);
        try { return json(await T.cariGrup()); } catch (e) { return json({error: err(e)}, 400); }
      }
      if (q.has('admin')) {
        if (!(await isAuthed(request))) return json({error: 'Silakan masuk sebagai admin.'}, 401);
        return json({...(await S.adminList()), tgToken: T.tokenReady()});
      }
      return json({error: 'Permintaan tidak dikenal.'}, 400);
    }
    if (request.method !== 'POST') return new Response(null, {status: 405, headers: {Allow: 'GET, POST'}});
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return json({error: 'Permintaan tidak diizinkan.'}, 403);
    if (!S.storageReady()) return json({error: 'Penyimpanan Vercel Blob belum terhubung.'}, 503);
    const raw = await request.text();
    if (raw.length > 8000) return json({error: 'Data terlalu besar.'}, 413);
    let b; try { b = JSON.parse(raw || '{}'); } catch { return json({error: 'Data tidak valid.'}, 400); }
    if (!b || typeof b !== 'object') return json({error: 'Data tidak valid.'}, 400);
    try {
      switch (b.action) {
        case 'daftar': {
          const a = await S.daftar(b);
          await T.kirim((await chat()), T.pesanBaru(a));
          return json({ok: true, affiliate: a});
        }
        case 'masuk': {
          const k = S.normKode(b.kode);
          if (terkunci(k)) return json({error: 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.'}, 429);
          try { return json({ok: true, ...(await S.masuk(b))}); }
          catch (e) { catatGagal(k); throw e; }
        }
        case 'klik': return json({ok: await S.klik(b.kode)});
        case 'lead': { const o = await S.lead(b); return json({ok: !!o}); }
      }
      if (!(await isAuthed(request))) return json({error: 'Sesi berakhir. Silakan masuk lagi.'}, 401);
      switch (b.action) {
        case 'settings': return json({ok: true, settings: await S.adminSettings(b)});
        case 'order': {
          const o = await S.adminOrder(b);
          if (o.status === 'disetujui' && o.sebelum !== 'disetujui') await T.kirim(await chat(), T.pesanDisetujui(o));
          return json({ok: true, order: o});
        }
        case 'addOrder': {
          const o = await S.adminAddOrder(b);
          await T.kirim(await chat(), T.pesanDisetujui(o));
          return json({ok: true, order: o});
        }
        case 'bayar': {
          const r = await S.adminBayar(b.kode);
          await T.kirim(await chat(), T.pesanDibayar(S.normKode(b.kode), r.total));
          return json({ok: true, ...r});
        }
        case 'tgtes': return json({ok: await T.tes(b.tgChat || await chat())});
        case 'affiliate': return json({ok: true, affiliate: await S.adminAffiliate(b)});
        case 'hapus': return json({ok: await S.adminHapus(b.kode)});
      }
    } catch (e) {
      return json({error: err(e)}, 400);
    }
    return json({error: 'Aksi tidak dikenal.'}, 400);
  }
};
