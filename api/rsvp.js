// API undangan digital: tamu login (nama + WA) & konfirmasi hadir; penyelenggara melihat daftar (login admin Voltix).
import {EVENTS, storageReady, normWa, cleanName, upsertGuest, listGuests} from '../server/rsvp-store.mjs';
import {isAuthed} from '../server/admin-store.mjs';

const json = (data, status = 200) => Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});
const hits = new Map(); // batas sederhana per IP (per instance)
const ipOf = r => (r.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'GET') {
      const event = url.searchParams.get('event');
      if (!EVENTS[event]) return json({error: 'Acara tidak ditemukan.'}, 404);
      if (!(await isAuthed(request))) return json({error: 'Silakan masuk dulu.'}, 401);
      if (!storageReady()) return json({error: 'Penyimpanan Vercel Blob belum terhubung.'}, 503);
      return json({event, title: EVENTS[event].title, guests: await listGuests(event)});
    }
    if (request.method !== 'POST') return new Response(null, {status: 405, headers: {Allow: 'GET, POST'}});
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return json({error: 'Permintaan tidak diizinkan.'}, 403);

    const ip = ipOf(request), h = hits.get(ip) || {n: 0, t: Date.now()};
    if (Date.now() - h.t > 60000) { h.n = 0; h.t = Date.now(); }
    if (++h.n > 30) return json({error: 'Terlalu sering. Coba lagi sebentar.'}, 429);
    hits.set(ip, h);

    const raw = await request.text();
    if (raw.length > 4000) return json({error: 'Data terlalu besar.'}, 413);
    let b; try { b = JSON.parse(raw || '{}'); } catch { return json({error: 'Data tidak valid.'}, 400); }
    const ev = EVENTS[b.event];
    if (!ev) return json({error: 'Acara tidak ditemukan.'}, 404);
    if (!storageReady()) return json({error: 'Penyimpanan belum siap. Hubungi penyelenggara.'}, 503);

    const name = cleanName(b.name), wa = normWa(b.wa);
    if (name.length < 2) return json({error: 'Isi nama kamu dulu ya.'}, 400);
    if (!wa) return json({error: 'Nomor WhatsApp belum benar (contoh 0812xxxxxxx).'}, 400);

    try {
      if (b.action === 'login') return json({ok: true, guest: await upsertGuest(b.event, {name, wa})});
      if (b.action === 'rsvp') {
        const status = b.status === 'hadir' ? 'hadir' : b.status === 'tidak' ? 'tidak' : null;
        if (!status) return json({error: 'Pilih hadir atau tidak.'}, 400);
        const count = Math.max(1, Math.min(ev.max, parseInt(b.count, 10) || 1));
        return json({ok: true, guest: await upsertGuest(b.event, {name, wa, status, count, note: cleanName(b.note)})});
      }
    } catch (e) {
      return json({error: 'Gagal menyimpan. Coba lagi.'}, 500);
    }
    return json({error: 'Aksi tidak dikenal.'}, 400);
  }
};
