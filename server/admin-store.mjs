// Penyimpanan konten dashboard (Vercel Blob) + sesi login admin.
import {createHmac, createHash, timingSafeEqual, scryptSync, randomBytes} from 'node:crypto';
import {put, get, list} from '@vercel/blob';

export const DEFAULT_CONTENT = {showDefaultBanners: true, hiddenDefaults: [], banners: [], products: [], templates: [], affiliates: [], social: {instagram: '', tiktok: '', posts: []}};
export const DEFAULT_SLIDES = ['digital', 'mesin', 'promo', 'wisuda'];
export const TEMPLATE_CATS = ['wisuda', 'ulang-tahun'];
export const PRODUCTS = ['Banner Ulang Tahun','Banner Usaha','Banner Wisuda','Banner Acara','Stiker','Gantungan Kunci','Baju Custom','Kartu Undangan','Poster Custom','Neon Box','Google Review Card'];
const COOKIE = 'vx_admin';
const MAX_AGE = 60 * 60 * 24 * 7; // 7 hari

export const env = () => ({
  user: process.env.ADMIN_USERNAME || '',
  pass: process.env.ADMIN_PASSWORD || '',
  blob: process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID || '',
  reset: String(process.env.ADMIN_RESET_CODE || '').trim()
});
// Akun admin: dari Environment Variables (jika diisi) atau dibuat sekali lewat /admin (disimpan ter-hash di Blob).
let credCache = null, credAt = 0;
async function storedCred() {
  if (!env().blob) return null;
  if (credCache && Date.now() - credAt < 60000) return credCache;
  try {
    const {blobs} = await list({prefix: 'admin/cred-', limit: 10});
    blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
    for (const b of blobs) {
      for (const access of ['public', 'private']) {
        try {
          const r = await get(b.url, {access, useCache: false});
          if (r) { const j = JSON.parse(await new Response(r.stream).text()); if (j && j.u && j.salt && j.hash) { credCache = j; credAt = Date.now(); return j; } }
        } catch (e) {}
      }
    }
  } catch (e) {}
  credCache = null; credAt = Date.now();
  return null;
}
const hashPw = (pw, salt) => scryptSync(String(pw), Buffer.from(salt, 'base64'), 32).toString('base64');
export async function configured() {
  const e = env();
  const envLogin = !!(e.user && e.pass);
  const cred = envLogin ? null : await storedCred();
  return {login: envLogin || !!cred, storage: !!e.blob, canSetup: !envLogin && !cred && !!e.blob,
    envLogin, canReset: !envLogin && !!cred && !!e.blob && e.reset.length >= 8};
}
// Reset akun: hanya dengan ADMIN_RESET_CODE yang dipasang pemilik di Environment Variables Vercel.
export function resetCodeOk(code) {
  const r = env().reset;
  return r.length >= 8 && timingSafeEqual(h(code), h(r));
}
export async function createAdmin(username, password, resetCode) {
  const c = await configured();
  const viaReset = !c.canSetup && c.canReset && resetCodeOk(resetCode);
  if (!c.canSetup && !viaReset) throw new Error(resetCode != null ? 'Kode reset salah.' : 'Akun admin sudah ada.');
  username = String(username || '').trim();
  if (!/^[\w.\-]{3,40}$/.test(username)) throw new Error('Username 3–40 karakter (huruf, angka, titik, strip).');
  if (String(password || '').length < 8) throw new Error('Password minimal 8 karakter.');
  const salt = randomBytes(16).toString('base64');
  const rec = {u: username, salt, hash: hashPw(password, salt), at: new Date().toISOString()};
  await putAny('admin/cred-' + Date.now().toString(36) + '-' + randomBytes(12).toString('hex') + '.json', JSON.stringify(rec), 'application/json', false, true);
  credCache = rec; credAt = Date.now();
}
async function secret() {
  const e = env();
  const cred = (e.user && e.pass) ? null : await storedCred();
  return createHash('sha256').update('vx|' + e.user + '|' + e.pass + '|' + e.blob + '|' + (cred ? cred.hash : '')).digest();
}
const signWith = (k, v) => createHmac('sha256', k).update(v).digest('base64url');
const same = (a, b) => {const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y);};
const h = v => createHash('sha256').update(String(v || '')).digest();

export async function checkLogin(username, password) {
  const e = env();
  if (e.user && e.pass) return timingSafeEqual(h(username), h(e.user)) & timingSafeEqual(h(password), h(e.pass)) ? true : false;
  const cred = await storedCred();
  if (!cred) return false;
  const okU = timingSafeEqual(h(username), h(cred.u));
  const okP = same(hashPw(password, cred.salt), cred.hash);
  return okU && okP;
}
export async function sessionCookie() {
  const exp = String(Math.floor(Date.now() / 1000) + MAX_AGE);
  return `${COOKIE}=${exp}.${signWith(await secret(), exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${MAX_AGE}`;
}
export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
// Login admin dimatikan atas permintaan pemilik (Des 2026): semua halaman admin langsung terbuka.
// Untuk menyalakan lagi, hapus baris "return true" di bawah ini.
export async function isAuthed(request) {
  return true;
  if (!(await configured()).login) return false;
  const raw = (request.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='));
  if (!raw) return false;
  const [exp, sig] = raw.slice(COOKIE.length + 1).split('.');
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now() / 1000) return false;
  return same(sig, signWith(await secret(), exp));
}

// ---------- Blob ----------
let mode = null; // 'public' | 'private'
async function putAny(pathname, body, contentType, overwrite, preferPrivate) {
  const opts = {contentType, addRandomSuffix: false, allowOverwrite: !!overwrite, cacheControlMaxAge: overwrite ? 60 : 31536000};
  const order = preferPrivate ? ['private', 'public'] : (mode === 'private' ? ['private'] : ['public', 'private']);
  let lastErr;
  for (const access of order) {
    try {
      const r = await put(pathname, body, {...opts, access});
      if (!preferPrivate) mode = access;
      return {url: access === 'public' ? r.url : '/api/media?p=' + encodeURIComponent(pathname), access};
    } catch (e) { lastErr = e; if (!/private|public|access/i.test(String(e && e.message))) throw e; }
  }
  throw lastErr;
}
let lastGood = null; // konten terakhir yang berhasil dibaca/disimpan (per instance)
export async function readContent() {
  if (!env().blob) return DEFAULT_CONTENT;
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const access of mode === 'private' ? ['private', 'public'] : ['public', 'private']) {
      try {
        const r = await get('content.json', {access, useCache: false});
        if (!r) { lastErr = new Error('content.json tidak terbaca'); continue; }
        mode = access;
        return (lastGood = clean(JSON.parse(await new Response(r.stream).text())));
      } catch (e) {
        if (e && e.name === 'BlobNotFoundError') return DEFAULT_CONTENT;
        lastErr = e;
      }
    }
  }
  // Jangan pernah jatuh ke konten bawaan saat gagal baca: banner yang sudah dihapus akan muncul lagi.
  if (lastGood) return lastGood;
  throw lastErr || new Error('Gagal membaca konten.');
}
export async function writeContent(data) {
  const c = clean(data);
  await putAny('content.json', JSON.stringify(c, null, 2), 'application/json', true);
  lastGood = c;
  return c;
}
export async function saveImage(name, type, base64) {
  if (!/^image\/(webp|jpeg|png)$/.test(type)) throw new Error('Format gambar harus WEBP, JPG, atau PNG.');
  const buf = Buffer.from(String(base64 || ''), 'base64');
  if (!buf.length || buf.length > 3 * 1024 * 1024) throw new Error('Ukuran gambar maksimal 3 MB.');
  const ext = type === 'image/png' ? 'png' : type === 'image/jpeg' ? 'jpg' : 'webp';
  const base = String(name || 'gambar').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'gambar';
  const pathname = `uploads/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}-${base}.${ext}`;
  return putAny(pathname, buf, type, false);
}
export async function readMedia(pathname) {
  if (!/^uploads\/[\w.\-]+$/.test(pathname)) return null;
  for (const access of ['private', 'public']) {
    try { const r = await get(pathname, {access}); if (r) return r; } catch (e) {}
  }
  return null;
}

// ---------- Validasi ----------
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
export const validImage = u => /^https:\/\/[a-z0-9-]+\.(public|private)\.blob\.vercel-storage\.com\/uploads\/[\w.\-]+$/i.test(u) || /^\/api\/media\?p=uploads%2F[\w.\-]+$/i.test(u) || /^uploads\/[\w.\-]+$/.test(u);
const validLink = u => u === '' || u === '?pesan=1' || /^#[\w-]{1,40}$/.test(u) || /^https?:\/\/[^\s"'<>]{3,300}$/i.test(u);
export function clean(d) {
  d = d && typeof d === 'object' ? d : {};
  const banners = (Array.isArray(d.banners) ? d.banners : []).slice(0, 12).map(b => ({
    image: str(b && b.image, 400), alt: str(b && b.alt, 140), link: str(b && b.link, 300), active: !(b && b.active === false)
  })).filter(b => validImage(b.image)).map(b => ({...b, link: validLink(b.link) ? b.link : ''}));
  const products = (Array.isArray(d.products) ? d.products : []).slice(0, 60).map(p => ({
    image: str(p && p.image, 400), name: str(p && p.name, 80), price: str(p && p.price, 40), category: str(p && p.category, 60),
    product: PRODUCTS.includes(p && p.product) ? p.product : 'Banner Ulang Tahun', badge: str(p && p.badge, 16),
    shopee: /^https:\/\/([\w-]+\.)*shopee\.co\.id\/[^\s"'<>]{0,300}$/i.test(str(p && p.shopee, 320)) ? str(p.shopee, 320) : '',
    active: !(p && p.active === false)
  })).filter(p => validImage(p.image) && p.name);
  const templates = (Array.isArray(d.templates) ? d.templates : []).slice(0, 400).map(t => ({
    image: str(t && t.image, 400), title: str(t && t.title, 80), code: str(t && t.code, 24).replace(/[^\w.\-#]/g, ''),
    category: TEMPLATE_CATS.includes(t && t.category) ? t.category : 'ulang-tahun', badge: str(t && t.badge, 16),
    active: !(t && t.active === false)
  })).filter(t => validImage(t.image) && t.title);
  const affiliates = (Array.isArray(d.affiliates) ? d.affiliates : []).slice(0, 20).map(a => ({
    image: str(a && a.image, 400), title: str(a && a.title, 80), label: str(a && a.label, 20),
    link: /^https:\/\/[^\s"'<>]{3,500}$/i.test(str(a && a.link, 520)) ? str(a.link, 520) : '',
    active: !(a && a.active === false)
  })).filter(a => validImage(a.image) && a.link);
  const social = cleanSocial(d.social);
  const hiddenDefaults = d.showDefaultBanners === false ? [...DEFAULT_SLIDES]
    : DEFAULT_SLIDES.filter(k => Array.isArray(d.hiddenDefaults) && d.hiddenDefaults.includes(k));
  return {showDefaultBanners: hiddenDefaults.length < DEFAULT_SLIDES.length, hiddenDefaults, banners, products, templates, affiliates, social};
}

// ---------- Konten Instagram & TikTok ----------
// Link postingan dinormalkan ke bentuk resmi; link lain (atau link pendek yang belum dibuka) ditolak.
export function parseSocial(u) {
  u = String(u || '').trim();
  let m = u.match(/^https?:\/\/(?:www\.|m\.)?instagram\.com\/(?:[\w.]{1,30}\/)?(p|reels?|tv)\/([\w-]{5,40})(?:[/?#]|$)/i);
  if (m) {
    const kind = /^reel/i.test(m[1]) ? 'reel' : m[1].toLowerCase();
    return {platform: 'instagram', kind, id: m[2], url: `https://www.instagram.com/${kind}/${m[2]}/`};
  }
  m = u.match(/^https?:\/\/(?:www\.|m\.)?tiktok\.com\/@([\w.]{1,40})\/(video|photo)\/(\d{8,25})(?:[/?#]|$)/i);
  if (m) {
    const kind = m[2].toLowerCase();
    return {platform: 'tiktok', kind, id: m[3], user: m[1], url: `https://www.tiktok.com/@${m[1]}/${kind}/${m[3]}`};
  }
  return null;
}
// Link profil: terima "@nama", "nama", atau link profil lengkap.
export function parseProfile(platform, u) {
  u = String(u || '').trim();
  if (!u) return '';
  let h = '';
  if (platform === 'instagram') {
    const m = u.match(/^(?:https?:\/\/(?:www\.)?instagram\.com\/)?@?([A-Za-z0-9._]{1,30})\/?(?:[?#].*)?$/);
    if (m && !/^(p|reel|reels|tv|explore|stories)$/i.test(m[1])) h = m[1];
    return h ? `https://www.instagram.com/${h}/` : '';
  }
  const m = u.match(/^(?:https?:\/\/(?:www\.)?tiktok\.com\/)?@?([A-Za-z0-9._]{2,30})\/?(?:[?#].*)?$/);
  if (m) h = m[1];
  return h ? `https://www.tiktok.com/@${h}` : '';
}
export function cleanSocial(s) {
  s = s && typeof s === 'object' ? s : {};
  const seen = new Set();
  const posts = (Array.isArray(s.posts) ? s.posts : []).slice(0, 40).map(p => {
    const r = parseSocial(p && p.url);
    if (!r || seen.has(r.platform + r.id)) return null;
    seen.add(r.platform + r.id);
    return {...r, caption: str(p && p.caption, 140), active: !(p && p.active === false)};
  }).filter(Boolean);
  return {instagram: parseProfile('instagram', s.instagram), tiktok: parseProfile('tiktok', s.tiktok), posts};
}
// Buka link pendek (vt.tiktok.com, instagram.com/share/…) jadi link postingan lengkap.
const SOCIAL_HOST = /^(?:[\w-]+\.)*(?:tiktok\.com|instagram\.com|instagr\.am)$/i;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
export async function resolveSocial(input, fetcher = fetch) {
  let u = String(input || '').trim();
  if (!/^https?:\/\//i.test(u) && /^(?:[\w-]+\.)*(tiktok\.com|instagram\.com|instagr\.am)\//i.test(u)) u = 'https://' + u;
  let hit = parseSocial(u);
  for (let hop = 0; !hit && hop < 6; hop++) {
    let url;
    try { url = new URL(u); } catch { break; }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') break;
    if (!SOCIAL_HOST.test(url.hostname)) break;
    let r;
    try { r = await fetcher(url.href, {redirect: 'manual', headers: {'user-agent': UA, accept: 'text/html'}, signal: AbortSignal.timeout(8000)}); } catch { break; }
    const loc = r.headers.get('location');
    if (!loc) break;
    u = new URL(loc, url).href;
    hit = parseSocial(u);
  }
  if (!hit) throw new Error('Link belum dikenali. Pakai link postingan/reel Instagram atau video TikTok (dari tombol Bagikan → Salin link).');
  if (hit.platform === 'tiktok') {
    try {
      const r = await fetcher('https://www.tiktok.com/oembed?url=' + encodeURIComponent(hit.url), {headers: {'user-agent': UA}, signal: AbortSignal.timeout(6000)});
      if (r.ok) { const j = await r.json(); if (j && j.title) hit.title = str(j.title, 140); }
    } catch (e) {}
  }
  return hit;
}
