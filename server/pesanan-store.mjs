// Penyimpanan jadwal pesanan banner: satu file JSON di Vercel Blob dengan nama rahasia (turunan token).
// Penulisan memakai ifMatch, jadi dua pesanan yang masuk bersamaan tidak saling menimpa dan kuota tetap benar.
// Deployment pratinjau memakai file terpisah supaya uji coba tidak masuk ke jadwal asli.
import {createHash, randomBytes} from 'node:crypto';
import {rapikan, Salah} from './pesanan-inti.mjs';
import * as J from './blob-json.mjs';
const blob = () => import('@vercel/blob');
const token = () => process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID || '';
export const siap = () => !!token();
export const produksi = () => process.env.VERCEL_ENV === 'production';
const FILE = () => (produksi() ? 'pesanan/data-' : 'pesanan-uji/data-') + createHash('sha256').update('voltix-pesanan:' + token()).digest('hex').slice(0, 40) + '.json';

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

export const lihat = async () => rapikan((await J.baca(FILE())).data);
// fn mengubah data lalu mengembalikan hasil.
export const ubahData = fn => J.ubah(FILE(), lama => { const data = rapikan(lama), hasil = fn(data); return {data, hasil}; });
