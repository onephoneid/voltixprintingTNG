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
