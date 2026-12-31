// Akun pelanggan: masuk dengan Google atau email + sandi. Satu file per akun, namanya turunan rahasia dari email.
// Catatan: email dari pendaftaran biasa belum terbukti milik pendaftar. Saat pemilik aslinya masuk lewat Google,
// sandi dan sesi lama di akun itu dihapus supaya pendaftar palsu tidak ikut masuk.
import {createHmac, createHash, createPublicKey, randomBytes, scrypt, timingSafeEqual, verify} from 'node:crypto';
import {promisify} from 'node:util';
import * as J from './blob-json.mjs';
import {rapikanWa, Salah} from './pesanan-inti.mjs';
import {produksi} from './pesanan-store.mjs';

const acakSandi = promisify(scrypt), COOKIE = 'vx_akun', UMUR = 60 * 60 * 24 * 60;
const rahasia = () => createHash('sha256').update('voltix-akun:' + (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID || '')).digest();
const tanda = v => createHmac('sha256', rahasia()).update(v).digest('hex');
const sama = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const str = (v, n) => String(v == null ? '' : v).replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
export const googleId = () => /^[\w-]+\.apps\.googleusercontent\.com$/.test(String(process.env.GOOGLE_CLIENT_ID || '').trim()) ? process.env.GOOGLE_CLIENT_ID.trim() : '';

export function rapikanEmail(v) {
  const e = String(v || '').trim().toLowerCase();
  if (e.length > 120 || !/^[^\s@<>"']+@[a-z0-9.-]+\.[a-z]{2,}$/.test(e)) throw new Salah('Alamat email belum benar.');
  return e;
}
export const idDari = email => tanda('id|' + email).slice(0, 40);
const file = id => `${produksi() ? 'akun' : 'akun-uji'}/${id}.json`;
export const publik = a => ({nama: a.nama, email: a.email, wa: a.wa, google: !!a.google, sandi: !!a.hash});
const versiBaru = () => randomBytes(6).toString('hex');

async function hash(sandi, garam) { return (await acakSandi(String(sandi), Buffer.from(garam, 'base64'), 32)).toString('base64'); }
async function pasangSandi(a, sandi) {
  sandi = String(sandi || '');
  if (sandi.length < 8 || sandi.length > 200) throw new Salah('Sandi minimal 8 karakter.');
  if (/^(.)\1+$/.test(sandi) || ['12345678', '123456789', '1234567890', 'password', 'qwertyuiop'].includes(sandi.toLowerCase()) || sandi.toLowerCase() === a.email) throw new Salah('Sandi terlalu mudah ditebak. Pilih yang lain.');
  a.garam = randomBytes(16).toString('base64'); a.hash = await hash(sandi, a.garam); a.v = versiBaru();
}
const cocok = async (a, sandi) => !!(a && a.hash) && sama(await hash(sandi, a.garam), a.hash);

// ---------- sesi ----------
export function kue(id, v, umur = UMUR) {
  const isi = `${id}.${v}.${Math.floor(Date.now() / 1000) + umur}`;
  return `${COOKIE}=${isi}.${tanda('sesi|' + isi)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${umur}`;
}
export const hapusKue = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
export async function dariKue(request) { // -> akun lengkap atau null
  const c = (request.headers.get('cookie') || '').split(/;\s*/).find(x => x.startsWith(COOKIE + '='));
  const m = c && /^(([0-9a-f]{40})\.([0-9a-f]{12})\.(\d{10}))\.([0-9a-f]{64})$/.exec(c.slice(COOKIE.length + 1));
  if (!m || !sama(m[5], tanda('sesi|' + m[1])) || +m[4] < Date.now() / 1000) return null;
  const a = (await J.baca(file(m[2]))).data;
  return a && sama(a.v, m[3]) ? {id: m[2], ...a} : null;
}

// ---------- email + sandi ----------
export async function daftar(b) {
  const email = rapikanEmail(b.email), nama = str(b.nama, 60), wa = rapikanWa(b.wa), id = idDari(email);
  if (nama.length < 2) throw new Salah('Isi namamu.');
  if (!wa) throw new Salah('Nomor WhatsApp belum benar, contoh 0812xxxxxxx.');
  const baru = {email, nama, wa, buat: Date.now()};
  await pasangSandi(baru, b.sandi);
  const {data} = await J.ubah(file(id), lama => { if (lama) throw new Salah('Email ini sudah punya akun. Silakan masuk.', 409); return {data: baru}; });
  return {id, a: data};
}
export async function masuk(b) {
  const id = idDari(rapikanEmail(b.email)), a = (await J.baca(file(id))).data;
  if (!a || !a.hash) await hash('x', 'AAAA'); // waktu jawab sama walau akun tidak ada
  if (!(await cocok(a, b.sandi))) throw new Salah('Email atau sandi salah.', 401);
  return {id, a};
}
export async function gantiSandi(id, lama, baru) {
  const {data} = await J.ubah(file(id), async a => {
    if (!a) throw new Salah('Akun tidak ditemukan.', 404);
    if (a.hash && !(await cocok(a, lama))) throw new Salah('Sandi lama salah.', 401);
    await pasangSandi(a, baru); return {data: a};
  });
  return data;
}
export async function profil(id, b) {
  const nama = str(b.nama, 60), wa = rapikanWa(b.wa);
  if (nama.length < 2) throw new Salah('Isi namamu.');
  if (!wa) throw new Salah('Nomor WhatsApp belum benar, contoh 0812xxxxxxx.');
  return (await J.ubah(file(id), a => { if (!a) throw new Salah('Akun tidak ditemukan.', 404); a.nama = nama; a.wa = wa; return {data: a}; })).data;
}
export const hapus = id => J.buang(file(id));

// ---------- Google ----------
let certs = null, certsAt = 0;
async function kunciGoogle(kid, segar) {
  if (!certs || segar || Date.now() - certsAt > 3600000) {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/certs', {signal: AbortSignal.timeout(6000)});
    if (!r.ok) throw new Salah('Google sedang tidak bisa dihubungi. Coba lagi.', 502);
    certs = (await r.json()).keys || []; certsAt = Date.now();
  }
  const k = certs.find(x => x.kid === kid && x.kty === 'RSA');
  return k || (segar ? null : Date.now() - certsAt > 60000 ? kunciGoogle(kid, true) : null);
}
export async function periksaGoogle(token, kini = Date.now()) {
  const gagal = new Salah('Login Google tidak valid. Coba masuk lagi.', 401), p = String(token || '').split('.'), aud = googleId();
  if (!aud) throw new Salah('Login Google belum diaktifkan.', 503);
  if (p.length !== 3 || token.length > 5000) throw gagal;
  let h, d; try { h = JSON.parse(Buffer.from(p[0], 'base64url')); d = JSON.parse(Buffer.from(p[1], 'base64url')); } catch { throw gagal; }
  if (h.alg !== 'RS256') throw gagal;
  const k = await kunciGoogle(h.kid);
  if (!k || !verify('RSA-SHA256', Buffer.from(p[0] + '.' + p[1]), createPublicKey({key: k, format: 'jwk'}), Buffer.from(p[2], 'base64url'))) throw gagal;
  const s = kini / 1000;
  if (d.aud !== aud || !['accounts.google.com', 'https://accounts.google.com'].includes(d.iss) || !(d.exp > s) || d.iat > s + 300 || !d.sub) throw gagal;
  if (d.email_verified !== true || !d.email) throw new Salah('Email akun Google ini belum terverifikasi.', 401);
  return {sub: String(d.sub), email: rapikanEmail(d.email), nama: str(d.name, 60)};
}
export async function masukGoogle(token) {
  const g = await periksaGoogle(token), id = idDari(g.email), ada = (await J.baca(file(id))).data;
  if (ada && ada.google === g.sub) return {id, a: ada};
  if (ada && ada.google) throw new Salah('Email ini terhubung ke akun Google lain. Hubungi admin.', 409);
  const {data} = await J.ubah(file(id), a => {
    if (!a) return {data: {email: g.email, nama: g.nama || g.email.split('@')[0], wa: '', google: g.sub, v: versiBaru(), buat: Date.now()}};
    delete a.hash; delete a.garam; a.google = g.sub; a.nama = g.nama || a.nama; a.wa = ''; a.v = versiBaru();
    return {data: a};
  });
  return {id, a: data};
}

// ---------- admin: bantu pelanggan yang lupa sandi ----------
export async function cariAdmin(email) { const a = (await J.baca(file(idDari(rapikanEmail(email))))).data; if (!a) throw new Salah('Belum ada akun dengan email itu.', 404); return {...publik(a), buat: a.buat}; }
export async function sandiSementara(email) {
  const h = 'abcdefghjkmnpqrstuvwxyz23456789', sandi = [...randomBytes(10)].map(x => h[x % h.length]).join('');
  await J.ubah(file(idDari(rapikanEmail(email))), async a => { if (!a) throw new Salah('Belum ada akun dengan email itu.', 404); await pasangSandi(a, sandi); return {data: a}; });
  return sandi;
}
