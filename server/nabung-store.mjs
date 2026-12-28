// Akun aplikasi Nabung Nikah: satu akun untuk berdua, masuk dengan nomor WhatsApp + PIN.
// Nama file selalu acak dan hanya bisa ditemukan lewat list() (butuh token), jadi isi tabungan tidak bisa ditebak alamatnya.
import {createHash, randomBytes, randomInt, scryptSync, timingSafeEqual} from 'node:crypto';
import {put, get, list, del} from '@vercel/blob';
import {gabung} from './nabung-gabung.mjs';
import {simpanBukti} from './bukti.mjs';

export const HARGA = 5000;
export const TEMA = ['jawa', 'bali', 'minang', 'betawi', 'megamendung', 'melati', 'lentera', 'perahu', 'antariksa', 'kucing'];
export const siap = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const COOKIE = 'vx_nabung', UMUR = 60 * 60 * 24 * 180, KUNCI_MS = 15 * 60 * 1000, MAKS_GAGAL = 6;
const sha = v => createHash('sha256').update(String(v)).digest('hex');
const sama = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const hashPin = (pin, garam) => scryptSync(String(pin), Buffer.from(garam, 'base64'), 32).toString('base64');
const str = (v, n) => String(v == null ? '' : v).replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, n);
export class Salah extends Error { constructor(pesan, status = 400) { super(pesan); this.status = status; } }

export function rapikanWa(v) {
  let n = String(v || '').replace(/\D/g, '');
  if (n.startsWith('0')) n = '62' + n.slice(1); else if (n.startsWith('8')) n = '62' + n;
  return /^628\d{7,11}$/.test(n) ? n : '';
}
const idDari = wa => sha('nabung|' + wa).slice(0, 32);
const huruf = v => (String(v || '').normalize('NFKD').toUpperCase().match(/[A-Z]/) || [''])[0];
export function cekPin(pin) {
  if (!/^\d{6}$/.test(String(pin || ''))) throw new Salah('PIN harus 6 angka.');
  if (/^(\d)\1{5}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin)) throw new Salah('PIN terlalu mudah ditebak. Pilih angka lain.');
}

// ---------- isi tabungan ----------
const angka = v => { const n = Math.round(Number(v)); return n > 0 && n < 1e13 ? n : 0; };
const waktu = (v, kini) => { const n = Math.round(Number(v)); return n > 0 ? Math.min(n, kini + 60000) : 0; };
const tgl = v => /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
export function bersihkan(d, kini = Date.now()) {
  d = d && typeof d === 'object' ? d : {};
  const pos = [...new Set((Array.isArray(d.pos) ? d.pos : []).map(x => str(x, 40)).filter(Boolean))].slice(0, 60);
  const ang = {}; for (const k of pos) { const n = angka(d.anggaran && Object.hasOwn(d.anggaran, k) ? d.anggaran[k] : 0); if (n) ang[k] = n; }
  const w = {}; for (const k of ['target', 'tgl', 'anggaran', 'pos', 'rek']) w[k] = waktu(d.w && d.w[k], kini);
  const okId = x => /^[a-z0-9]{6,24}$/.test(x);
  const hapus = Object.fromEntries(Object.entries(d.hapus && typeof d.hapus === 'object' ? d.hapus : {}).filter(([k]) => okId(k)).map(([k, v]) => [k, waktu(v, kini)]).sort((a, b) => b[1] - a[1]).slice(0, 300));
  const items = (Array.isArray(d.items) ? d.items : []).filter(x => x && okId(x.id) && angka(x.jumlah) && tgl(x.tanggal)).slice(-2000).map(x => ({
    id: x.id, u: waktu(x.u, kini), jumlah: angka(x.jumlah), tanggal: x.tanggal, catatan: str(x.catatan, 80), oleh: x.oleh === 'A' || x.oleh === 'B' ? x.oleh : '', ...(x.pending ? {pending: true} : {})}));
  const r = d.rek && typeof d.rek === 'object' ? d.rek : {};
  const out = {w, hapus, items, target: angka(d.target), tgl: tgl(d.tgl), rek: {bank: str(r.bank, 30), no: String(r.no || '').replace(/\D/g, '').slice(0, 20), an: str(r.an, 50)}};
  if (Array.isArray(d.pos)) { out.pos = pos; out.anggaran = ang; }
  return out;
}

// ---------- berkas ----------
const dirOf = id => `nabung/${id}/`;
async function bacaBerkas(p) {
  for (const access of ['private', 'public']) {
    try { const r = await get(p, {access, useCache: false}); if (r) return JSON.parse(await new Response(r.stream).text()); }
    catch (e) { if (e && e.name === 'BlobNotFoundError') return null; }
  }
  return null;
}
async function ambil(id) {
  const {blobs} = await list({prefix: dirOf(id), limit: 50});
  const nama = blobs.map(b => b.pathname).sort();
  if (!nama.length) return null;
  const rec = await bacaBerkas(nama[nama.length - 1]);
  if (!rec) throw new Salah('Data belum bisa dibuka. Coba lagi sebentar.', 503);
  return {rec, nama};
}
async function simpan(id, rec, lama) {
  const terakhir = lama && lama.length ? parseInt(lama[lama.length - 1].slice(dirOf(id).length).split('-')[0], 36) : 0;
  const p = dirOf(id) + Math.max(Date.now(), terakhir + 1).toString(36).padStart(9, '0') + '-' + randomBytes(15).toString('hex') + '.json';
  let gagal;
  for (const access of ['private', 'public']) {
    try { await put(p, JSON.stringify(rec), {contentType: 'application/json', addRandomSuffix: false, cacheControlMaxAge: 60, access}); gagal = null; break; }
    catch (e) { gagal = e; if (!/private|public|access/i.test(String(e && e.message))) throw e; }
  }
  if (gagal) throw gagal;
  if (lama && lama.length) await del(lama).catch(() => {});
}

// ---------- sesi ----------
export const kue = (id, token) => `${COOKIE}=${id}.${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${UMUR}`;
export const hapusKue = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
const bacaKue = request => { const c = (request.headers.get('cookie') || '').split(/;\s*/).find(x => x.startsWith(COOKIE + '=')); const m = c && /^([0-9a-f]{32})\.([\w-]{20,60})$/.exec(c.slice(COOKIE.length + 1)); return m ? {id: m[1], token: m[2]} : null; };
function sesiBaru(rec) {
  const token = randomBytes(24).toString('base64url');
  rec.sesi = [...(rec.sesi || []), {h: sha(token), t: Date.now()}].slice(-8);
  return token;
}
export async function masukDariKue(request) {
  const k = bacaKue(request); if (!k) return null;
  const a = await ambil(k.id); if (!a) return null;
  const h = sha(k.token);
  if (!(a.rec.sesi || []).some(s => sama(s.h, h) && Date.now() - s.t < UMUR * 1000)) return null;
  return {id: k.id, token: k.token, ...a};
}
export const akun = r => ({kode: r.kode, wa: r.wa, tema: r.tema, a: r.a, b: r.b, status: r.status, harga: HARGA, bukti: r.bukti ? (r.bukti.cek || 'baru') : ''});
export const keluaran = r => ({akun: akun(r), ...(r.status === 'lunas' ? {data: r.data || {}} : {})});

// ---------- tindakan pelanggan ----------
async function cocokkanPin(id, a, pin) {
  const g = a.rec.gagal || {n: 0, t: 0}, basi = Date.now() - g.t > KUNCI_MS;
  if (!basi && g.n >= MAKS_GAGAL) throw new Salah('Terlalu banyak PIN salah. Coba lagi 15 menit lagi.', 429);
  if (sama(hashPin(pin, a.rec.garam), a.rec.hash)) { a.rec.gagal = {n: 0, t: 0}; return; }
  a.rec.gagal = {n: basi ? 1 : g.n + 1, t: Date.now()};
  await simpan(id, a.rec, a.nama);
  throw new Salah('Nomor atau PIN salah.', 401);
}
export async function daftar(b) {
  const wa = rapikanWa(b.wa), ha = huruf(b.a), hb = huruf(b.b);
  if (!TEMA.includes(b.tema)) throw new Salah('Pilih temanya dulu.');
  if (!ha || !hb) throw new Salah('Isi huruf depan nama kalian berdua.');
  if (!wa) throw new Salah('Nomor WhatsApp belum benar, contoh 0812xxxxxxx.');
  cekPin(b.pin);
  const id = idDari(wa), a = await ambil(id);
  if (a) {
    try { await cocokkanPin(id, a, b.pin); }
    catch (e) { throw e.status === 401 ? new Salah('Nomor ini sudah terdaftar. Masuk dengan PIN-nya, atau hubungi admin kalau lupa.', 409) : e; }
    if (a.rec.status === 'lunas') throw new Salah('Nomor ini sudah punya aplikasi. Silakan masuk.', 409);
    Object.assign(a.rec, {tema: b.tema, a: ha, b: hb});
    const token = sesiBaru(a.rec); await simpan(id, a.rec, a.nama); return {id, token, rec: a.rec};
  }
  const garam = randomBytes(16).toString('base64');
  const rec = {kode: 'NN' + randomBytes(8).toString('base64').replace(/[^A-Z0-9]/gi, '').toUpperCase().replace(/[O0I1L]/g, '7').slice(0, 5).padEnd(5, 'X'), wa, garam, hash: hashPin(b.pin, garam), tema: b.tema, a: ha, b: hb, status: 'menunggu', createdAt: new Date().toISOString(), data: {}};
  const token = sesiBaru(rec); await simpan(id, rec); return {id, token, rec};
}
export async function masuk(b) {
  const wa = rapikanWa(b.wa); if (!wa || !/^\d{6}$/.test(String(b.pin || ''))) throw new Salah('Isi nomor WhatsApp dan 6 angka PIN.');
  const id = idDari(wa), a = await ambil(id);
  if (!a) { hashPin(b.pin, 'AAAAAAAAAAAAAAAAAAAAAA=='); throw new Salah('Nomor atau PIN salah.', 401); }
  await cocokkanPin(id, a, b.pin);
  const token = sesiBaru(a.rec); await simpan(id, a.rec, a.nama); return {id, token, rec: a.rec};
}
export async function keluar(s) { const h = sha(s.token); s.rec.sesi = (s.rec.sesi || []).filter(x => x.h !== h); await simpan(s.id, s.rec, s.nama); }
export async function simpanData(s, data) {
  if (s.rec.status !== 'lunas') throw new Salah('Aplikasi belum aktif. Selesaikan pembayaran dulu.', 402);
  const baru = bersihkan(gabung(bersihkan(s.rec.data), bersihkan(data)));
  if (JSON.stringify(baru) !== JSON.stringify(s.rec.data)) { s.rec.data = baru; s.rec.diubah = new Date().toISOString(); await simpan(s.id, s.rec, s.nama); }
  return s.rec;
}
export async function gantiPin(s, lama, baru) {
  await cocokkanPin(s.id, s, lama); cekPin(baru);
  s.rec.garam = randomBytes(16).toString('base64'); s.rec.hash = hashPin(baru, s.rec.garam);
  const h = sha(s.token); s.rec.sesi = s.rec.sesi.filter(x => x.h === h); // HP lain harus masuk lagi dengan PIN baru
  await simpan(s.id, s.rec, s.nama);
}

// ---------- admin (isi tabungan tidak pernah dikirim ke admin) ----------
export async function semua() {
  const per = new Map(); let cursor;
  do { const r = await list({prefix: 'nabung/', limit: 1000, cursor}); for (const b of r.blobs) { const id = b.pathname.split('/')[1]; if (!per.has(id) || per.get(id) < b.pathname) per.set(id, b.pathname); } cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
  const recs = await Promise.all([...per].map(async ([id, p]) => { const r = await bacaBerkas(p); return r && {id, ...akun(r), createdAt: r.createdAt, paidAt: r.paidAt || '', buktiAt: r.bukti ? r.bukti.at : ''}; }));
  return recs.filter(Boolean).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
const cari = async id => { const a = /^[0-9a-f]{32}$/.test(String(id)) ? await ambil(id) : null; if (!a) throw new Salah('Pesanan tidak ditemukan.', 404); return a; };
export async function setStatus(id, status) {
  if (!['menunggu', 'lunas'].includes(status)) throw new Salah('Data tidak valid.');
  const a = await cari(id); a.rec.status = status; a.rec.paidAt = status === 'lunas' ? new Date().toISOString() : '';
  if (a.rec.bukti) a.rec.bukti = status === 'lunas' ? {...a.rec.bukti, cek: 'cocok'} : {...a.rec.bukti, cek: 'tolak', tolak: (a.rec.bukti.tolak || 0) + 1};
  await simpan(id, a.rec, a.nama); return akun(a.rec);
}
export async function letakBukti(id) { const a = await cari(id); return a.rec.bukti ? a.rec.bukti.p : ''; }
// Pelanggan mengunggah bukti transfer: aplikasi langsung terbuka, kecuali buktinya pernah ditolak admin.
export async function terimaBukti(s, foto, asli) {
  const r = s.rec; if (r.status === 'lunas') return r;
  let b; try { b = await simpanBukti('nabung:' + s.id, foto, asli); } catch (e) { throw new Salah(e.message); }
  const tolak = r.bukti && r.bukti.tolak || 0;
  r.bukti = {...b, cek: '', ...(tolak ? {tolak} : {})};
  if (!tolak) { r.status = 'lunas'; r.paidAt = b.at; }
  await simpan(s.id, r, s.nama); return r;
}
export async function resetPin(id) {
  const a = await cari(id); let pin; do { pin = String(randomInt(0, 1e6)).padStart(6, '0'); try { cekPin(pin); break; } catch (e) {} } while (true);
  a.rec.garam = randomBytes(16).toString('base64'); a.rec.hash = hashPin(pin, a.rec.garam); a.rec.sesi = []; a.rec.gagal = {n: 0, t: 0};
  await simpan(id, a.rec, a.nama); return pin;
}
