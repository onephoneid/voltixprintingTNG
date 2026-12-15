// QR Google Review Voltix: QR "kosong" yang diisi link ulasan Google saat ada pesanan.
// Semua QR disimpan dalam satu file JSON di Vercel Blob: qr-review/index.json
//   { items: { VXAB12C: {id, link, nama, wa, createdAt, updatedAt} } }
import {randomInt} from 'node:crypto';
import {put, get} from '@vercel/blob';

export const storageReady = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const FILE = 'qr-review/index.json';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // tanpa 0/O/1/I agar mudah dibaca

export const validId = id => /^VX[A-Z2-9]{5}$/.test(String(id || ''));
export const normId = id => String(id || '').trim().toUpperCase();
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

function normWa(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '62' + d.slice(1); else if (d.startsWith('8')) d = '62' + d;
  return /^62\d{8,13}$/.test(d) ? d : '';
}

// Terima link ulasan Google, link Maps, atau Place ID (ChIJ...). Hanya https.
export function cleanLink(v) {
  let s = String(v || '').trim();
  if (!s) return '';
  if (/^ChIJ[\w-]{10,}$/.test(s)) return 'https://search.google.com/local/writereview?placeid=' + s;
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  s = s.replace(/^http:\/\//i, 'https://');
  let u; try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'https:' || !u.hostname.includes('.') || s.length > 600 || /[\s"<>]/.test(s)) return null;
  return u.toString();
}

async function readAll() {
  for (const access of ['private', 'public']) {
    try {
      const r = await get(FILE, {access, useCache: false});
      if (r) { const d = JSON.parse(await new Response(r.stream).text()); return d && d.items ? d : {items: {}}; }
    } catch (e) { if (e && e.name === 'BlobNotFoundError') return {items: {}}; }
  }
  return {items: {}};
}
async function writeAll(data) {
  const opts = {contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60};
  let last;
  for (const access of ['private', 'public']) {
    try { await put(FILE, JSON.stringify(data), {...opts, access}); return; }
    catch (e) { last = e; if (!/private|public|access/i.test(String(e && e.message))) throw e; }
  }
  throw last;
}

function newId(items) {
  for (;;) {
    let id = 'VX';
    for (let i = 0; i < 5; i++) id += ABC[randomInt(ABC.length)];
    if (!items[id]) return id;
  }
}

export async function getOne(id) {
  id = normId(id);
  if (!validId(id)) return null;
  const d = await readAll();
  return d.items[id] || null;
}

export async function listAll() {
  const d = await readAll();
  return Object.values(d.items).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

// Buat 1 QR (boleh langsung berisi link) atau beberapa QR kosong sekaligus.
export async function create({jumlah = 1, link = '', nama = '', wa = ''} = {}) {
  const n = Math.max(1, Math.min(200, Math.floor(Number(jumlah) || 1)));
  const l = cleanLink(link);
  if (l === null) throw new Error('Link tidak valid.');
  const d = await readAll();
  if (Object.keys(d.items).length + n > 5000) throw new Error('Jumlah QR sudah terlalu banyak.');
  const now = new Date().toISOString(), out = [];
  for (let i = 0; i < n; i++) {
    const id = newId(d.items);
    const item = {id, link: n === 1 ? l : '', nama: n === 1 ? str(nama, 80) : '', wa: n === 1 ? normWa(wa) : '', createdAt: now, updatedAt: now};
    d.items[id] = item; out.push(item);
  }
  await writeAll(d);
  return out;
}

export async function save({id, link, nama, wa}) {
  id = normId(id);
  if (!validId(id)) throw new Error('Kode QR tidak valid.');
  const l = cleanLink(link);
  if (l === null) throw new Error('Link tidak valid. Tempel link ulasan Google (https://...).');
  const d = await readAll();
  const cur = d.items[id];
  if (!cur) throw new Error('Kode QR tidak terdaftar.');
  d.items[id] = {...cur, link: l, nama: str(nama, 80), wa: normWa(wa), updatedAt: new Date().toISOString()};
  await writeAll(d);
  return d.items[id];
}

export async function remove(id) {
  id = normId(id);
  const d = await readAll();
  if (!d.items[id]) return false;
  delete d.items[id];
  await writeAll(d);
  return true;
}

// ---------- Cari Place ID lewat Google Places API (Text Search New) ----------
// Butuh env GOOGLE_MAPS_API_KEY (Places API (New) aktif) di project Vercel.
export const placesKey = () => String(process.env.GOOGLE_MAPS_API_KEY || process.env.GOOGLE_PLACES_API_KEY || '').trim();
export async function cariTempat(query, fetchImpl = fetch) {
  const q = str(query, 160);
  if (q.length < 3) throw new Error('Ketik minimal 3 huruf (nama usaha + area).');
  const key = placesKey();
  if (!key) throw new Error('GOOGLE_MAPS_API_KEY belum diisi di Vercel. Tempel link ulasan secara manual dulu.');
  const r = await fetchImpl('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.googleMapsUri'},
    body: JSON.stringify({textQuery: q, languageCode: 'id', regionCode: 'ID', pageSize: 8})
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Google menolak pencarian: ' + str(d && d.error && d.error.message || r.status, 160));
  return (d.places || []).filter(p => /^[\w-]{10,}$/.test(String(p.id || ''))).map(p => ({
    placeId: p.id,
    nama: str(p.displayName && p.displayName.text, 100),
    alamat: str(p.formattedAddress, 200),
    maps: /^https:\/\//.test(String(p.googleMapsUri || '')) ? String(p.googleMapsUri) : '',
    link: 'https://search.google.com/local/writereview?placeid=' + p.id
  }));
}
