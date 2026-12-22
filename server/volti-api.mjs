// API "Tanya Volti", dilayani lewat /api/recent-orders?volti=1 karena paket Vercel gratis dibatasi 12 fungsi.
// GET: apakah AI aktif. POST {pesan:[{dari:'kakak'|'volti',teks}]}: jawaban AI.
import {aktif, rapikan, jawab} from './volti-ai.mjs';

const json = (data, status = 200) => Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});
const hits = new Map(); // batas per IP (per instance): 8/menit, 60/hari
const ipOf = r => (r.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
function kebanyakan(ip) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const h = hits.get(ip) || {m: 0, tm: now, d: 0, td: now};
  if (now - h.tm > 60000) { h.m = 0; h.tm = now; }
  if (now - h.td > 86400000) { h.d = 0; h.td = now; }
  h.m++; h.d++; hits.set(ip, h);
  return h.m > 8 || h.d > 60;
}

export const voltiApi = {
  async fetch(request) {
    if (request.method === 'GET') return json({aktif: aktif()});
    if (request.method !== 'POST') return new Response(null, {status: 405, headers: {Allow: 'GET, POST'}});
    if (request.headers.get('origin') !== new URL(request.url).origin) return json({error: 'Permintaan tidak diizinkan.'}, 403);
    if (!aktif()) return json({error: 'Volti AI belum aktif.'}, 503);
    if (kebanyakan(ipOf(request))) return json({error: 'Pertanyaannya terlalu cepat, Kak. Coba lagi sebentar atau chat admin.'}, 429);
    const raw = await request.text();
    if (raw.length > 20000) return json({error: 'Pesan terlalu panjang.'}, 413);
    let b; try { b = JSON.parse(raw); } catch { return json({error: 'Data tidak valid.'}, 400); }
    const contents = rapikan(b?.pesan);
    if (!contents) return json({error: 'Tulis pertanyaannya dulu ya, Kak (maksimal 500 huruf).'}, 400);
    const teks = await jawab(contents);
    return teks ? json({teks}) : json({error: 'Volti sedang tidak bisa menjawab. Chat admin lewat WhatsApp ya, Kak.'}, 502);
  }
};
