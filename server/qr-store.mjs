// QR dinamis untuk Google Review Card. Disimpan di Vercel Blob: qr/<id>.json.
// QR dicetak kosong (isinya /r/<id>). Scan pertama: pemilik mengisi link ulasan Google + membuat PIN.
// Scan berikutnya langsung diteruskan ke link tersebut. Link bisa diganti dengan PIN, atau di-reset admin.
import {createHash, randomBytes, timingSafeEqual} from 'node:crypto';
import {put, get, list} from '@vercel/blob';

const ABC = 'abcdefghjkmnpqrstuvwxyz23456789'; // tanpa huruf/angka yang mirip (0/o, 1/l/i)
export const validId = id => /^[a-z0-9]{6}$/.test(String(id || ''));
export const validPin = p => /^\d{4,6}$/.test(String(p || ''));
const fileOf = id => `qr/${id}.json`;
const hashPin = (id, pin) => createHash('sha256').update(id + ':' + String(pin)).digest('hex');
const samePin = (rec, pin) => {
  if (!rec.pinHash || !validPin(pin)) return false;
  const a = Buffer.from(hashPin(rec.id, pin)), b = Buffer.from(rec.pinHash);
  return a.length === b.length && timingSafeEqual(a, b);
};
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);

// Hanya link Google (ulasan / Maps / profil bisnis), supaya QR tidak bisa dipakai untuk mengarahkan ke situs lain.
export function cleanReviewUrl(v) {
  let u;
  try { u = new URL(String(v || '').trim()); } catch { return ''; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return '';
  const h = u.hostname.toLowerCase(), p = u.pathname;
  const google = /^(www\.)?google\.(com|co\.id|[a-z]{2,3}|com\.[a-z]{2}|co\.[a-z]{2})$/.test(h);
  const ok =
    h === 'g.page' ||
    h === 'maps.app.goo.gl' ||
    (h === 'goo.gl' && p.startsWith('/maps')) ||
    (h === 'g.co' && p.startsWith('/kgs/')) ||
    h === 'search.google.com' ||
    h === 'business.google.com' ||
    /^maps\.google\.[a-z.]+$/.test(h) ||
    (google && (p.startsWith('/maps') || p === '/search' || p.startsWith('/local')));
  const s = u.toString();
  return ok && s.length <= 1500 ? s : '';
}

async function readRec(id) {
  if (!validId(id)) return null;
  for (const access of ['private', 'public']) {
    try { const r = await get(fileOf(id), {access, useCache: false}); if (r) return JSON.parse(await new Response(r.stream).text()); }
    catch (e) { if (e && e.name === 'BlobNotFoundError') return null; }
  }
  return null;
}
async function writeRec(rec) {
  const opts = {contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60};
  let last;
  for (const access of ['private', 'public']) {
    try { await put(fileOf(rec.id), JSON.stringify(rec), {...opts, access}); return rec; }
    catch (e) { last = e; if (!/private|public|access/i.test(String(e && e.message))) throw e; }
  }
  throw last;
}

const newId = () => Array.from(randomBytes(6), b => ABC[b % ABC.length]).join('');
const pub = r => ({id: r.id, aktif: !!r.url});
const forAdmin = r => ({id: r.id, label: r.label || '', url: r.url || '', aktif: !!r.url, adaPin: !!r.pinHash, scans: r.scans || 0, createdAt: r.createdAt, claimedAt: r.claimedAt || '', lastScanAt: r.lastScanAt || ''});

export async function getRec(id) { return readRec(id); }
export async function info(id) { const r = await readRec(id); return r && pub(r); }

// Scan: kembalikan link tujuan (dan catat jumlah scan), atau '' kalau QR masih kosong.
export async function scan(id) {
  const r = await readRec(id);
  if (!r) return null;
  if (!r.url) return {url: ''};
  r.scans = (r.scans || 0) + 1; r.lastScanAt = new Date().toISOString();
  try { await writeRec(r); } catch (e) {}
  return {url: r.url};
}

export async function activate(id, url, pin) {
  const r = await readRec(id);
  if (!r) throw Object.assign(new Error('QR tidak dikenal.'), {status: 404});
  if (r.url) throw Object.assign(new Error('QR ini sudah aktif. Untuk mengganti link, pakai menu Ganti link + PIN.'), {status: 409});
  const u = cleanReviewUrl(url);
  if (!u) throw Object.assign(new Error('Tempel link ulasan/Google Maps bisnis yang valid (contoh: https://g.page/r/... atau https://maps.app.goo.gl/...).'), {status: 400});
  if (!validPin(pin)) throw Object.assign(new Error('Buat PIN 4–6 angka.'), {status: 400});
  r.url = u; r.pinHash = hashPin(r.id, pin); r.claimedAt = r.updatedAt = new Date().toISOString();
  return pub(await writeRec(r));
}

export async function change(id, url, pin) {
  const r = await readRec(id);
  if (!r) throw Object.assign(new Error('QR tidak dikenal.'), {status: 404});
  if (!r.url) throw Object.assign(new Error('QR ini belum aktif.'), {status: 409});
  if (!samePin(r, pin)) throw Object.assign(new Error('PIN salah.'), {status: 403});
  const u = cleanReviewUrl(url);
  if (!u) throw Object.assign(new Error('Tempel link ulasan/Google Maps bisnis yang valid.'), {status: 400});
  r.url = u; r.updatedAt = new Date().toISOString();
  return pub(await writeRec(r));
}

// ---------- Admin ----------
export async function createBatch(n, label) {
  n = Math.max(1, Math.min(100, Math.floor(Number(n) || 0)));
  const now = new Date().toISOString(), out = [];
  for (let i = 0; i < n; i++) {
    let id;
    do { id = newId(); } while (out.some(r => r.id === id) || await readRec(id));
    const rec = {id, label: str(label, 60), url: '', pinHash: '', scans: 0, createdAt: now};
    await writeRec(rec); out.push(forAdmin(rec));
  }
  return out;
}

export async function listAll() {
  const paths = [];
  let cursor;
  do {
    const r = await list({prefix: 'qr/', limit: 1000, cursor});
    paths.push(...r.blobs.map(b => b.pathname)); cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  const ids = paths.map(p => (/^qr\/([a-z0-9]{6})\.json$/.exec(p) || [])[1]).filter(Boolean);
  const recs = [];
  for (let i = 0; i < ids.length; i += 20) recs.push(...(await Promise.all(ids.slice(i, i + 20).map(readRec))).filter(Boolean));
  return recs.map(forAdmin).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || a.id.localeCompare(b.id));
}

export async function adminSet(id, {url, label, reset}) {
  const r = await readRec(id);
  if (!r) throw Object.assign(new Error('QR tidak dikenal.'), {status: 404});
  if (reset) { r.url = ''; r.pinHash = ''; r.claimedAt = ''; }
  if (label !== undefined) r.label = str(label, 60);
  if (url !== undefined && url !== '') {
    const u = cleanReviewUrl(url);
    if (!u) throw Object.assign(new Error('Link harus link ulasan/Google Maps bisnis.'), {status: 400});
    r.url = u; r.claimedAt = r.claimedAt || new Date().toISOString();
  }
  r.updatedAt = new Date().toISOString();
  return forAdmin(await writeRec(r));
}
