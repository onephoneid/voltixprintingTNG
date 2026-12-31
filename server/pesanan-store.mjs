// Penyimpanan jadwal pesanan banner: satu file JSON di Vercel Blob dengan nama rahasia (turunan token).
// Penulisan memakai ifMatch, jadi dua pesanan yang masuk bersamaan tidak saling menimpa dan kuota tetap benar.
// Deployment pratinjau memakai file terpisah supaya uji coba tidak masuk ke jadwal asli.
import {createHash, randomBytes} from 'node:crypto';
import {rapikan, Salah} from './pesanan-inti.mjs';
const blob = () => import('@vercel/blob');
const token = () => process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID || '';
export const siap = () => !!token();
export const produksi = () => process.env.VERCEL_ENV === 'production';
const FILE = () => (produksi() ? 'pesanan/data-' : 'pesanan-uji/data-') + createHash('sha256').update('voltix-pesanan:' + token()).digest('hex').slice(0, 40) + '.json';
const norm = e => String(e || '').replace(/^W\//, '').replace(/"/g, '');
const tidur = ms => new Promise(r => setTimeout(r, ms));

// ---------- foto pelanggan & desain ----------
// Hanya dibuka lewat API dengan id pesanan yang rahasia, nama filenya acak.
const DIR = id => `${produksi() ? 'pesanan' : 'pesanan-uji'}/foto/${id}/`;
const memFoto = new Map();
export async function simpanGambar(id, base64) {
  const buf = Buffer.from(String(base64 || ''), 'base64');
  if (buf.length < 100 || buf.length > 3 * 1024 * 1024) throw new Salah('Ukuran gambar maksimal 3 MB.', 413);
  const hex = buf.subarray(0, 12).toString('hex');
  const jenis = hex.startsWith('ffd8ff') ? ['jpg', 'image/jpeg'] : hex.startsWith('89504e470d0a1a0a') ? ['png', 'image/png'] : hex.startsWith('52494646') && hex.endsWith('57454250') ? ['webp', 'image/webp'] : null;
  if (!jenis) throw new Salah('Format gambar harus JPG, PNG, atau WEBP.');
  const nama = randomBytes(12).toString('hex') + '.' + jenis[0];
  if (process.env.VOLTIX_PESANAN_MEMORY) { memFoto.set(DIR(id) + nama, buf); return nama; }
  const B = await blob(); let akhir;
  for (const access of ['private', 'public']) {
    try { await B.put(DIR(id) + nama, buf, {contentType: jenis[1], addRandomSuffix: false, access}); return nama; }
    catch (e) { akhir = e; if (!/private|public|access/i.test(String(e && e.message))) throw e; }
  }
  throw akhir;
}
export async function bukaGambar(id, nama) {
  if (process.env.VOLTIX_PESANAN_MEMORY) { const b = memFoto.get(DIR(id) + nama); return b && new Response(b).body; }
  const B = await blob();
  for (const access of ['private', 'public']) { try { const r = await B.get(DIR(id) + nama, {access}); if (r) return r.stream; } catch {} }
  return null;
}
export async function hapusGambar(id, nama) {
  if (!nama.length || process.env.VOLTIX_PESANAN_MEMORY) return;
  try { await (await blob()).del(nama.map(n => DIR(id) + n)); } catch (e) { console.error('pesanan foto', e && e.message); }
}

let mem = null, cache = null; // cache: {etag, teks}; mem: tes lokal (VOLTIX_PESANAN_MEMORY=1)
async function baca(harusBaru) {
  if (process.env.VOLTIX_PESANAN_MEMORY) return {data: rapikan(mem && JSON.parse(mem)), etag: null};
  const B = await blob(), file = FILE();
  let h;
  try { h = await B.head(file); } catch (e) { if (e instanceof B.BlobNotFoundError || (e && e.name === 'BlobNotFoundError')) return {data: rapikan(null), etag: null}; throw e; }
  if (cache && cache.etag === norm(h.etag)) return {data: rapikan(JSON.parse(cache.teks)), etag: h.etag};
  const access = /\.private\.blob\./.test(h.url) ? 'private' : 'public';
  let teks = null;
  for (let i = 0; i < 4; i++) {
    if (i) await tidur(300 * i);
    // Store public dibaca lewat CDN: alamat diberi versi, lalu isinya dicocokkan dengan versi terbaru.
    const r = await B.get(access === 'public' ? `${h.url}?v=${encodeURIComponent(norm(h.etag))}${i ? '-' + i : ''}` : file, {access, useCache: false, headers: {'accept-encoding': 'identity'}});
    if (!r) continue;
    teks = await new Response(r.stream).text();
    const cocok = norm(r.blob.etag) === norm(h.etag) || (Buffer.byteLength(teks) === h.size && Math.abs(new Date(r.blob.uploadedAt) - new Date(h.uploadedAt)) < 2000);
    if (cocok) { cache = {etag: norm(h.etag), teks}; return {data: rapikan(JSON.parse(teks)), etag: h.etag}; }
  }
  if (harusBaru || teks === null) throw new Salah('Jadwal sedang diperbarui. Coba lagi sebentar.', 503);
  return {data: rapikan(JSON.parse(teks)), etag: null};
}
export const lihat = async () => (await baca(false)).data;

async function tulis(data, etag) {
  const teks = JSON.stringify(data);
  if (process.env.VOLTIX_PESANAN_MEMORY) { mem = teks; return; }
  const B = await blob(), opsi = {contentType: 'application/json', addRandomSuffix: false, cacheControlMaxAge: 60, ...(etag ? {allowOverwrite: true, ifMatch: etag} : {allowOverwrite: false})};
  let akhir;
  for (const access of ['private', 'public']) {
    try { const r = await B.put(FILE(), teks, {...opsi, access}); cache = r.etag ? {etag: norm(r.etag), teks} : null; return; }
    catch (e) { akhir = e; if (bentrok(e) || !/private|public|access/i.test(String(e && e.message))) throw e; }
  }
  throw akhir;
}
const bentrok = e => e && (e.name === 'BlobPreconditionFailedError' || /precondition|etag|already exists/i.test(String(e.message)));
// fn mengubah data lalu mengembalikan hasil. Diulang dengan data terbaru kalau ada yang menulis lebih dulu.
export async function ubahData(fn) {
  for (let i = 0; i < 5; i++) {
    const {data, etag} = await baca(true), hasil = fn(data);
    try { await tulis(data, etag); return {hasil, data}; }
    catch (e) { if (!bentrok(e)) throw e; cache = null; await tidur(120 + Math.random() * 300 * (i + 1)); }
  }
  throw new Salah('Jadwal sedang ramai. Coba kirim lagi.', 503);
}
