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

// Place ID Google Maps (ChIJ..., GhIJ..., Ei..., dll). Boleh diawali "place_id:" / "placeid=",
// atau di dalam link yang memuat placeid= / query_place_id=.
export function placeIdFrom(v) {
  let s = String(v || '').trim();
  const m = s.match(/[?&](?:placeid|place_id|query_place_id)=([\w-]{20,300})/i);
  if (m) return m[1];
  s = s.replace(/^place[\s_-]?id\s*[:=]?\s*/i, '');
  return /^(?=.*[A-Za-z])[A-Za-z0-9_-]{20,300}$/.test(s) ? s : '';
}
export const reviewLink = pid => 'https://search.google.com/local/writereview?placeid=' + pid;

// Terima link ulasan Google, link Maps, atau Place ID saja. Hanya https.
export function cleanLink(v) {
  let s = String(v || '').trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s) || /^https?:\/\/search\.google\.com\/local\/writereview/i.test(s)) {
    const pid = placeIdFrom(s);
    if (pid) return reviewLink(pid);
  }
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

// Buat 1–200 QR sekaligus; semuanya memakai link/nama/WA yang sama (boleh kosong).
export async function create({jumlah = 1, link = '', nama = '', wa = '', langsung = false} = {}) {
  const n = Math.max(1, Math.min(200, Math.floor(Number(jumlah) || 1)));
  const l = cleanLink(link);
  if (l === null) throw new Error('Link tidak valid.');
  const d = await readAll();
  if (Object.keys(d.items).length + n > 5000) throw new Error('Jumlah QR sudah terlalu banyak.');
  const now = new Date().toISOString(), out = [];
  for (let i = 0; i < n; i++) {
    const id = newId(d.items);
    const item = {id, link: l, nama: str(nama, 80), wa: normWa(wa), createdAt: now, updatedAt: now};
    if (l && langsung) item.langsung = true; // QR berisi link Google langsung, tanpa lewat /r/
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

// Hapus banyak QR sekaligus. Mengembalikan jumlah yang terhapus.
export async function removeMany(ids) {
  if (!Array.isArray(ids)) throw new Error('Daftar QR tidak valid.');
  const list = [...new Set(ids.slice(0, 2000).map(normId).filter(validId))];
  if (!list.length) return 0;
  const d = await readAll();
  let n = 0;
  for (const id of list) if (d.items[id]) { delete d.items[id]; n++; }
  if (n) await writeAll(d);
  return n;
}

// Kosongkan link banyak QR dinamis sekaligus (QR "langsung" dilewati: isinya tertanam di gambar QR).
export async function clearMany(ids) {
  if (!Array.isArray(ids)) throw new Error('Daftar QR tidak valid.');
  const list = [...new Set(ids.slice(0, 2000).map(normId).filter(validId))];
  const d = await readAll();
  const now = new Date().toISOString();
  let cleared = 0, skipped = 0;
  for (const id of list) {
    const it = d.items[id];
    if (!it) continue;
    if (it.langsung) { skipped++; continue; }
    if (it.link || it.nama || it.wa) { d.items[id] = {...it, link: '', nama: '', wa: '', updatedAt: now}; cleared++; }
  }
  if (cleared) await writeAll(d);
  return {cleared, skipped};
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
    link: reviewLink(p.id)
  }));
}

// Ambil nama & alamat dari Place ID (Place Details New). Butuh GOOGLE_MAPS_API_KEY.
export async function detailTempat(input, fetchImpl = fetch) {
  const pid = placeIdFrom(input);
  if (!pid) throw new Error('Place ID tidak valid.');
  const key = placesKey();
  if (!key) return {placeId: pid, nama: '', alamat: '', maps: '', link: reviewLink(pid)};
  const r = await fetchImpl('https://places.googleapis.com/v1/places/' + encodeURIComponent(pid) + '?languageCode=id&regionCode=ID', {
    headers: {'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'id,displayName,formattedAddress,googleMapsUri'}
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Place ID tidak ditemukan di Google: ' + str(d && d.error && d.error.message || r.status, 160));
  return {
    placeId: pid,
    nama: str(d.displayName && d.displayName.text, 100),
    alamat: str(d.formattedAddress, 200),
    maps: /^https:\/\//.test(String(d.googleMapsUri || '')) ? String(d.googleMapsUri) : '',
    link: reviewLink(pid)
  };
}
