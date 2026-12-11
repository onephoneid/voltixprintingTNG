// Unggah lagu untuk undangan digital (dikirim mentah, bukan JSON, agar muat batas 4,5 MB Vercel).
import {storageReady, saveAudio} from '../server/undangan-store.mjs';
const json = (data, status = 200) => Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});
const hits = new Map();
export default {
  async fetch(request) {
    if (request.method !== 'POST') return new Response(null, {status: 405, headers: {Allow: 'POST'}});
    if (!storageReady()) return json({error: 'Penyimpanan belum siap.'}, 503);
    const url = new URL(request.url), origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return json({error: 'Permintaan tidak diizinkan.'}, 403);
    const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
    const h = hits.get(ip) || {n: 0, t: Date.now()};
    if (Date.now() - h.t > 3600e3) { h.n = 0; h.t = Date.now(); }
    if (++h.n > 6) { hits.set(ip, h); return json({error: 'Terlalu sering mengunggah. Coba lagi nanti.'}, 429); }
    hits.set(ip, h);
    const len = Number(request.headers.get('content-length') || 0);
    if (len > 4.4 * 1024 * 1024) return json({error: 'Ukuran lagu maksimal 4 MB.'}, 413);
    try {
      const buf = Buffer.from(await request.arrayBuffer());
      const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      return json({ok: true, url: await saveAudio(buf, type)});
    } catch (e) {
      return json({error: e instanceof Error ? e.message : 'Gagal mengunggah lagu.'}, 400);
    }
  }
};
