// QR Google Review Voltix.
//  GET  /r/<ID>               -> (rewrite ke ?go=<ID>) langsung dialihkan ke link ulasan; QR kosong -> halaman admin isi link
//  GET  ?list=1               -> daftar QR (admin)
//  GET  ?place=<Place ID>     -> nama & alamat usaha dari Place ID (admin)
//  GET  ?cari=<nama usaha>    -> cari Place ID di Google (admin, butuh GOOGLE_MAPS_API_KEY)
//  POST {action:'create'|'save'|'delete'|'deleteMany'|'clearMany'} (admin)
import {storageReady, getOne, listAll, create, save, remove, removeMany, clearMany, normId, validId, cariTempat, detailTempat} from '../server/qr-review-store.mjs';
import {isAuthed} from '../server/admin-store.mjs';

const json = (data, status = 200) => Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});
const page = (title, msg, status = 200) => new Response(
  `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>` +
  `<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;background:#f3f4f6;color:#1f2937;text-align:center}` +
  `.c{background:#fff;border-radius:16px;padding:28px 22px;max-width:340px;box-shadow:0 2px 12px rgba(0,0,0,.06)}h1{font-size:20px;margin:0 0 8px}p{margin:0;color:#4b5563}small{display:block;margin-top:18px;color:#9ca3af}</style>` +
  `</head><body><div class="c"><h1>${title}</h1><p>${msg}</p><small>Kartu Review oleh Voltix Printing</small></div></body></html>`,
  {status, headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'}}
);

async function go(id) {
  id = normId(id);
  if (!validId(id)) return page('QR tidak valid', 'Kode QR ini tidak dikenali.', 404);
  if (!storageReady()) return page('Sedang perbaikan', 'Coba scan lagi beberapa saat lagi.', 503);
  const item = await getOne(id);
  if (!item) return page('QR tidak terdaftar', 'Kode QR ini belum terdaftar di Voltix.', 404);
  if (item.link) return new Response(null, {status: 302, headers: {Location: item.link, 'Cache-Control': 'no-store'}});
  // QR masih kosong: buka halaman admin untuk mengisi link (perlu login admin)
  return new Response(null, {status: 302, headers: {Location: '/admin/qr-review/?isi=' + id, 'Cache-Control': 'no-store'}});
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'GET') {
      if (url.searchParams.has('go')) return go(url.searchParams.get('go'));
      if (!(await isAuthed(request))) return json({error: 'Silakan masuk sebagai admin.'}, 401);
      if (url.searchParams.has('place')) {
        try { return json({item: await detailTempat(url.searchParams.get('place'))}); }
        catch (e) { return json({error: e instanceof Error ? e.message : 'Place ID gagal dicek.'}, 400); }
      }
      if (url.searchParams.has('cari')) {
        try { return json({items: await cariTempat(url.searchParams.get('cari'))}); }
        catch (e) { return json({error: e instanceof Error ? e.message : 'Pencarian gagal.'}, 400); }
      }
      if (!storageReady()) return json({error: 'Penyimpanan Vercel Blob belum terhubung.'}, 503);
      if (url.searchParams.get('id')) {
        const item = await getOne(url.searchParams.get('id'));
        return item ? json({item}) : json({error: 'Kode QR tidak terdaftar.'}, 404);
      }
      return json({items: await listAll()});
    }
    if (request.method !== 'POST') return new Response(null, {status: 405, headers: {Allow: 'GET, POST'}});
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return json({error: 'Permintaan tidak diizinkan.'}, 403);
    if (!(await isAuthed(request))) return json({error: 'Sesi berakhir. Silakan masuk lagi.'}, 401);
    if (!storageReady()) return json({error: 'Penyimpanan Vercel Blob belum terhubung.'}, 503);
    const raw = await request.text();
    if (raw.length > 40000) return json({error: 'Data terlalu besar.'}, 413);
    let b; try { b = JSON.parse(raw || '{}'); } catch { return json({error: 'Data tidak valid.'}, 400); }
    try {
      if (b.action === 'create') return json({ok: true, items: await create(b)});
      if (b.action === 'save') return json({ok: true, item: await save(b)});
      if (b.action === 'delete') return json({ok: await remove(b.id)});
      if (b.action === 'clearMany') return json({ok: true, ...(await clearMany(b.ids))});
      if (b.action === 'deleteMany') return json({ok: true, deleted: await removeMany(b.ids)});
    } catch (e) {
      return json({error: e instanceof Error ? e.message : 'Gagal menyimpan.'}, 400);
    }
    return json({error: 'Aksi tidak dikenal.'}, 400);
  }
};
