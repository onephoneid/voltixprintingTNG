// API undangan digital: tamu login (nama + WA) & konfirmasi hadir;
// penyelenggara membuat akun sendiri (username + password) untuk melihat daftar tamu.
import {EVENTS, storageReady, normWa, cleanName, upsertGuest, listGuests,
  hostCred, createHost, checkHost, hostCookie, clearHostCookie, isHost} from '../server/rsvp-store.mjs';

const json = (data, status = 200, extra = {}) => Response.json(data, {status, headers: {'Cache-Control': 'no-store', ...extra}});
const fails = new Map();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hits = new Map(); // batas sederhana per IP (per instance)
const ipOf = r => (r.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'GET') {
      const event = url.searchParams.get('event');
      if (!EVENTS[event]) return json({error: 'Acara tidak ditemukan.'}, 404);
      if (!storageReady()) return json({error: 'Penyimpanan Vercel Blob belum terhubung.'}, 503);
      if (!(await isHost(request, event))) return json({error: 'Silakan masuk dulu.', hasAccount: !!(await hostCred(event))}, 401);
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

    // ----- akun penyelenggara -----
    if (b.action === 'host-setup') {
      try { const c = await createHost(b.event, b.username, b.password); return json({ok: true}, 200, {'Set-Cookie': hostCookie(b.event, c)}); }
      catch (e) { return json({error: e instanceof Error ? e.message : 'Gagal membuat akun.'}, 400); }
    }
    if (b.action === 'host-login') {
      const f = fails.get(ip) || {n: 0, t: Date.now()};
      if (Date.now() - f.t > 15 * 60 * 1000) { f.n = 0; f.t = Date.now(); }
      if (f.n >= 8) return json({error: 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.'}, 429);
      const c = await hostCred(b.event);
      if (!c) return json({error: 'Akun belum dibuat.', hasAccount: false}, 400);
      if (!checkHost(c, b.username, b.password)) { f.n++; fails.set(ip, f); await sleep(800); return json({error: 'Username atau password salah.'}, 401); }
      fails.delete(ip);
      return json({ok: true}, 200, {'Set-Cookie': hostCookie(b.event, c)});
    }
    if (b.action === 'host-logout') return json({ok: true}, 200, {'Set-Cookie': clearHostCookie(b.event)});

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
