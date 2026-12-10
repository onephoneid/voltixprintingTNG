// Daftar tamu undangan digital (RSVP) — disimpan di Vercel Blob, satu file per tamu.
// Nama file = HMAC nomor WA (tidak bisa ditebak), jadi data tamu tidak terbuka walau store-nya public.
import {createHmac} from 'node:crypto';
import {put, get, list} from '@vercel/blob';

export const EVENTS = {'pizza-2027': {title: "Let's Make Pizza Together", max: 10}};
const key = () => process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID || '';
export const storageReady = () => !!key();

const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
export function normWa(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return /^62\d{8,13}$/.test(d) ? d : '';
}
export const cleanName = v => str(v, 60);
const fileOf = (event, wa) => `rsvp/${event}/${createHmac('sha256', key()).update(event + '|' + wa).digest('hex').slice(0, 32)}.json`;

async function readBlob(pathname) {
  for (const access of ['private', 'public']) {
    try {
      const r = await get(pathname, {access, useCache: false});
      if (r) return JSON.parse(await new Response(r.stream).text());
    } catch (e) { if (e && e.name === 'BlobNotFoundError') return null; }
  }
  return null;
}
async function writeBlob(pathname, data) {
  const opts = {contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60};
  let last;
  for (const access of ['private', 'public']) {
    try { await put(pathname, JSON.stringify(data), {...opts, access}); return; }
    catch (e) { last = e; if (!/private|public|access/i.test(String(e && e.message))) throw e; }
  }
  throw last;
}

// Tamu "login" (nama + WA) atau mengirim jawaban hadir/tidak.
export async function upsertGuest(event, {name, wa, status, count, note}) {
  const now = new Date().toISOString();
  const path = fileOf(event, wa);
  const old = (await readBlob(path)) || {wa, status: 'belum', count: 0, firstAt: now, visits: 0};
  const rec = {...old, name: name || old.name, wa, lastAt: now};
  if (status === undefined) rec.visits = (old.visits || 0) + 1;
  else {
    rec.status = status;
    rec.count = status === 'hadir' ? count : 0;
    rec.note = note || '';
    rec.answeredAt = now;
  }
  await writeBlob(path, rec);
  return rec;
}

export async function listGuests(event) {
  const out = [];
  let cursor;
  do {
    const r = await list({prefix: `rsvp/${event}/`, limit: 1000, cursor});
    const recs = await Promise.all(r.blobs.map(b => readBlob(b.pathname)));
    out.push(...recs.filter(Boolean));
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out.sort((a, b) => String(b.lastAt).localeCompare(String(a.lastAt)));
}
