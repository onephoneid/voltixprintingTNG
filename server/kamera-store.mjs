// Kamera Tamu: foto tamu di Vercel Blob. Satu file per foto: kamera/<id>/<waktu>-<tamu>-<acak>-<info>.<ext>
// Info (nama, misi, pesan) ikut di nama file, jadi satu list() cukup untuk seluruh album (hemat kuota Blob).
// Bagian acak membuat alamat foto tidak bisa ditebak; alamat baru diberikan setelah album dibuka.
import {randomBytes} from 'node:crypto';
import {put, get, list, del} from '@vercel/blob';
import {ambil, simpan, cocok, validId} from './undangan-store.mjs';
import {publik, misiBawaan, kuotaOf, rapikan} from './kamera-fase.mjs';

const str = (v, n) => [...String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, n).join('');
const POLA = /^kamera\/([a-z0-9]{6,12})\/([a-z0-9]{7,10})-([a-z0-9]{8})-([a-f0-9]{16})-([A-Za-z0-9_-]{2,900})\.(webp|jpg|m4a|webm|ogg)$/;
const SAMPUL = /^kamera-sampul\/[a-z0-9]{6,12}-[a-f0-9]{16}\.(webp|jpg)$/;
const AUDIO = {m4a: 'audio/mp4', webm: 'audio/webm', ogg: 'audio/ogg'};
export const jenisFile = p => ({webp: 'image/webp', jpg: 'image/jpeg', ...AUDIO})[String(p).split('.').pop()] || 'application/octet-stream';

export function bacaPath(p) {
  const m = POLA.exec(String(p || ''));
  if (!m) return null;
  let i = {};
  try { i = JSON.parse(Buffer.from(m[5], 'base64url').toString('utf8')) || {}; } catch { return null; }
  return {path: p, id: m[1], at: parseInt(m[2], 36), tamu: m[3], nama: str(i.n, 24), misi: str(i.m, 50), pesan: str(i.p, 80), suara: m[6] in AUDIO, detik: Math.min(60, parseInt(i.d, 10) || 0)};
}
const url = p => '/api/kamera?f=' + encodeURIComponent(p);
const keluar = f => ({url: url(f.path), at: f.at, nama: f.nama, misi: f.misi, pesan: f.pesan});

const cache = new Map(); // id -> {t, foto}; daftar per instance supaya list() jarang dipanggil
export async function daftar(id, umur = 0) {
  const c = cache.get(id);
  if (c && Date.now() - c.t < umur) return c.foto;
  const foto = []; let cursor;
  do {
    const r = await list({prefix: `kamera/${id}/`, limit: 1000, cursor});
    for (const b of r.blobs) { const f = bacaPath(b.pathname); if (f) foto.push(f); }
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  foto.sort((a, b) => b.at - a.at);
  cache.set(id, {t: Date.now(), foto});
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  return foto;
}

function info(rec) {
  const d = rec.data, jenis = d.jenis || 'ultah';
  return {id: rec.id, slug: rec.status === 'lunas' ? (rec.slug || '') : '', status: rec.status, jenis, tema: d.tema, nama: d.nama, judul: d.judul || '', tanggal: d.tanggal || ''};
}
export async function untukTamu(id) {
  const rec = await ambil(id), k = publik(rec);
  if (!k) return null;
  const out = {...info(rec), kamera: k};
  if (rec.kamera.sampul) out.sampul = url(rec.kamera.sampul);
  if (k.terbuka) {
    const L = (await daftar(rec.id, 20000)).filter(f => !f.suara); // pesan suara hanya untuk pemilik
    out.tamu = new Set(L.map(f => f.tamu)).size;
    out.foto = L.map(f => k.tampilNama ? keluar(f) : {...keluar(f), nama: ''});
  }
  return out;
}
export async function untukPemilik(id, key) {
  const rec = validId(id) ? await ambil(id, true) : null;
  return rec && cocok(key, rec.keyHash) ? lihatPemilik(rec) : null;
}
async function lihatPemilik(rec) {
  const jenis = rec.data.jenis || 'ultah', k = rec.kamera || {};
  return {...info(rec), paket: rec.data.paket, kuota: kuotaOf(rec.data.paket, rec.status), dukung: jenis !== 'ucapan',
    atur: {aktif: !!k.aktif, preset: k.preset || 'senja', rilis: k.rilis || 'besok', maks: k.maks || 12, misi: k.misi || misiBawaan(jenis === 'album' ? rec.data.acara : jenis), paksa: k.paksa || '', lihat: k.lihat || 'tamu', galeri: k.galeri !== false, suara: k.suara !== false, unduh: k.unduh !== false, tampilNama: k.tampilNama !== false},
    sampul: k.sampul ? url(k.sampul) : '',
    kamera: publik(rec), foto: rec.kamera ? (await daftar(rec.id)).map(f => ({...keluar(f), path: f.path, suara: f.suara, detik: f.detik})) : []};
}
export async function atur(id, key, a) {
  const rec = validId(id) ? await ambil(id, true) : null;
  if (!rec || !cocok(key, rec.keyHash)) throw new Error('Link pemilik tidak valid.');
  if ((rec.data.jenis || 'ultah') === 'ucapan') throw new Error('Kamera Tamu tidak tersedia untuk kartu ucapan.');
  if (a.aktif && !kuotaOf(rec.data.paket, rec.status)) throw new Error('Kamera Tamu ada di paket Premium dan Spesial.');
  rec.kamera = {...rapikan(a), ...(rec.kamera && rec.kamera.sampul ? {sampul: rec.kamera.sampul} : {})};
  await simpan(rec);
  return lihatPemilik(rec); // dari data yang baru disimpan, bukan dibaca ulang
}

function periksa(dataUrl) {
  const m = /^data:image\/(webp|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) throw new Error('Format foto tidak dikenali.');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length < 500 || buf.length > 900 * 1024) throw new Error('Ukuran foto tidak sesuai. Coba lagi.');
  const webp = buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP', jpg = buf[0] === 0xff && buf[1] === 0xd8;
  if (!webp && !jpg) throw new Error('File ini bukan foto.');
  return {buf, ext: webp ? 'webp' : 'jpg', type: webp ? 'image/webp' : 'image/jpeg'};
}
export async function kirim(b, now = Date.now()) {
  const rec = await ambil(b.id), k = publik(rec, now);
  if (!k) throw new Error('Kamera tidak aktif di undangan ini.');
  if (k.fase === 'tunggu') throw new Error('Kamera belum dibuka. Tunggu hari acaranya ya.');
  if (k.fase !== 'kamera') throw new Error('Kamera sudah ditutup karena acaranya selesai.');
  const tamu = String(b.tamu || ''), nama = str(b.nama, 24);
  if (!/^[a-z0-9]{8}$/.test(tamu)) throw new Error('Muat ulang halaman ini, lalu coba lagi.');
  if (nama.length < 2) throw new Error('Isi nama kamu dulu ya.');
  const suara = !!b.suara;
  if (suara && !k.suara) throw new Error('Pesan suara tidak diaktifkan di acara ini.');
  const {buf, ext, type} = suara ? periksaSuara(b.suara) : periksa(b.foto);
  const semua = await daftar(rec.id, 60000);
  if (semua.length >= k.kuota) throw new Error('Rol film acara ini sudah penuh.');
  const milik = semua.filter(f => f.tamu === tamu), pakai = milik.filter(f => !f.suara).length;
  if (suara ? milik.length - pakai >= 3 : pakai >= k.maks) throw new Error(suara ? 'Kamu sudah mengirim 3 pesan suara.' : 'Jatah jepretanmu sudah habis.');
  const isi = {n: nama, m: k.misi.includes(b.misi) ? b.misi : undefined, p: str(b.pesan, 80) || undefined, d: suara ? Math.max(1, Math.min(60, Math.round(+b.detik) || 1)) : undefined};
  const nama64 = () => Buffer.from(JSON.stringify(isi)).toString('base64url');
  if (nama64().length > 800) isi.p = undefined;
  const pathname = `kamera/${rec.id}/${now.toString(36)}-${tamu}-${randomBytes(8).toString('hex')}-${nama64()}.${ext}`;
  await taruh(pathname, buf, type);
  semua.unshift(bacaPath(pathname));
  return {sisa: Math.max(0, Math.min(k.maks - pakai - (suara ? 0 : 1), k.kuota - semua.length))};
}
async function taruh(pathname, buf, type) {
  let last;
  for (const access of ['private', 'public']) {
    try { await put(pathname, buf, {access, contentType: type, addRandomSuffix: false, cacheControlMaxAge: 86400}); return; }
    catch (e) { last = e; if (!/private|public|access/i.test(String(e && e.message))) throw e; }
  }
  throw last;
}
function periksaSuara(dataUrl) {
  const m = /^data:audio\/[a-z0-9.+-]+(?:;\s*codecs=[^;,]+)?;base64,([A-Za-z0-9+/=]+)$/i.exec(String(dataUrl || ''));
  if (!m) throw new Error('Format rekaman tidak dikenali.');
  const buf = Buffer.from(m[1], 'base64');
  if (buf.length < 300 || buf.length > 900 * 1024) throw new Error('Rekaman terlalu pendek atau terlalu panjang.');
  const ext = buf.readUInt32BE(0) === 0x1a45dfa3 ? 'webm' : buf.toString('latin1', 4, 8) === 'ftyp' ? 'm4a' : buf.toString('latin1', 0, 4) === 'OggS' ? 'ogg' : '';
  if (!ext) throw new Error('File ini bukan rekaman suara.');
  return {buf, ext, type: AUDIO[ext]};
}
export async function pasangSampul(id, key, foto) {
  const rec = validId(id) ? await ambil(id, true) : null;
  if (!rec || !cocok(key, rec.keyHash)) throw new Error('Link pemilik tidak valid.');
  const lama = rec.kamera && rec.kamera.sampul;
  rec.kamera = {...(rec.kamera || rapikan({misi: misiBawaan(rec.data.jenis === 'album' ? rec.data.acara : rec.data.jenis || 'ultah')}))};
  delete rec.kamera.sampul;
  if (foto) {
    const {buf, ext, type} = periksa(foto), p = `kamera-sampul/${rec.id}-${randomBytes(8).toString('hex')}.${ext}`;
    await taruh(p, buf, type);
    rec.kamera.sampul = p;
  }
  await simpan(rec);
  if (lama) await del(lama).catch(() => {});
  return lihatPemilik(rec);
}
// Hapus seluruh isi album (foto, suara, sampul) dan matikan kameranya.
export async function kosongkan(id, key) {
  const rec = validId(id) ? await ambil(id, true) : null;
  if (!rec || !cocok(key, rec.keyHash)) throw new Error('Link pemilik tidak valid.');
  const semua = (await daftar(rec.id)).map(f => f.path);
  if (rec.kamera && rec.kamera.sampul) semua.push(rec.kamera.sampul);
  for (let i = 0; i < semua.length; i += 100) await del(semua.slice(i, i + 100));
  cache.delete(rec.id);
  if (rec.kamera) { delete rec.kamera.sampul; rec.kamera.aktif = false; await simpan(rec); }
  return lihatPemilik(rec);
}
export async function hapus(id, key, path) {
  const rec = validId(id) ? await ambil(id) : null, f = bacaPath(path);
  if (!rec || !cocok(key, rec.keyHash)) throw new Error('Link pemilik tidak valid.');
  if (!f || f.id !== rec.id) throw new Error('Foto tidak ditemukan.');
  await del(path);
  cache.delete(rec.id);
}
export async function bacaFoto(p) {
  if (!bacaPath(p) && !SAMPUL.test(String(p))) return null;
  for (const access of ['private', 'public']) { try { const r = await get(p, {access}); if (r) return r; } catch (e) {} }
  return null;
}
