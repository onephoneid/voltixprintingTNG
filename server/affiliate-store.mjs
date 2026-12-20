// Program Affiliate Voltix.
// Semua data disimpan dalam satu file JSON di Vercel Blob: affiliate/index.json
//   (nama file acak, lihat FILE_)
//   {
//     settings:   {komisi: 10, minCair: 50000, hari: 30},
//     affiliates: { KODE: {kode, nama, wa, pin:{salt,hash}, status:'aktif'|'nonaktif', klik, createdAt} },
//     orders:     [ {id, kode, noOrder, produk, sumber, total, komisi, status, createdAt, updatedAt, dibayarAt} ]
//   }
// Status order: menunggu (baru masuk dari WA) -> disetujui (komisi masuk saldo) -> dibayar. Atau batal.
// Data pelanggan (nama, alamat, nomor WA) TIDAK disimpan di sini — hanya no. order & produk.
import {randomBytes, randomInt, scryptSync, timingSafeEqual, createHash} from 'node:crypto';
const blob = () => import('@vercel/blob'); // dimuat saat dipakai saja (tes lokal tanpa node_modules)

export const storageReady = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
// Nama file diturunkan dari token Blob (rahasia), jadi tidak bisa ditebak walau store-nya public.
const FILE_ = () => 'affiliate/data-' + createHash('sha256').update('voltix-affiliate:' + (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID || '')).digest('hex').slice(0, 32) + '.json';
export const DEFAULTS = {komisi: 10, minCair: 50000, hari: 30, telegram: '', tgChat: ''};
const RESERVED = new Set(['ADMIN', 'VOLTIX', 'TEST', 'NULL', 'UNDEFINED', 'API', 'AFFILIATE']);
const STATUS = ['menunggu', 'disetujui', 'dibayar', 'batal'];

export const normKode = k => String(k || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
export const validKode = k => /^[A-Z0-9]{3,12}$/.test(k);
export const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
export function normWa(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '62' + d.slice(1); else if (d.startsWith('8')) d = '62' + d;
  return /^62\d{8,13}$/.test(d) ? d : '';
}
const money = v => typeof v === 'number' ? Math.max(0, Math.min(1e10, Math.round(v) || 0)) : Math.max(0, Math.min(1e10, Number(String(v == null ? '' : v).replace(/[,.]\d{1,2}$/, '').replace(/\D/g, '')) || 0));

// ---------- PIN ----------
export function hashPin(pin) {
  const salt = randomBytes(16).toString('hex');
  return {salt, hash: scryptSync(String(pin), salt, 32).toString('hex')};
}
export function checkPin(pin, rec) {
  if (!rec || !rec.salt || !rec.hash) return false;
  const a = scryptSync(String(pin), rec.salt, 32), b = Buffer.from(rec.hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

// ---------- Blob ----------
const empty = () => ({settings: {...DEFAULTS}, affiliates: {}, orders: []});
function fix(d) {
  if (!d || typeof d !== 'object') return empty();
  return {settings: {...DEFAULTS, ...(d.settings || {})}, affiliates: d.affiliates || {}, orders: Array.isArray(d.orders) ? d.orders : []};
}
let mem = null; // dipakai tes lokal tanpa Blob (VOLTIX_AFFILIATE_MEMORY=1)
async function readAll() {
  if (process.env.VOLTIX_AFFILIATE_MEMORY) return fix(mem && JSON.parse(mem));
  for (const access of ['private', 'public']) {
    try {
      const r = await (await blob()).get(FILE_(), {access, useCache: false});
      if (r) return fix(JSON.parse(await new Response(r.stream).text()));
    } catch (e) { if (e && e.name === 'BlobNotFoundError') return empty(); }
  }
  return empty();
}
async function writeAll(data) {
  if (process.env.VOLTIX_AFFILIATE_MEMORY) { mem = JSON.stringify(data); return; }
  const opts = {contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60};
  let last;
  for (const access of ['private', 'public']) {
    try { await (await blob()).put(FILE_(), JSON.stringify(data), {...opts, access}); return; }
    catch (e) { last = e; if (!/private|public|access/i.test(String(e && e.message))) throw e; }
  }
  throw last;
}

// ---------- Hitungan ----------
function stats(kode, d) {
  const mine = d.orders.filter(o => o.kode === kode);
  const sum = s => mine.filter(o => o.status === s).reduce((t, o) => t + (o.komisi || 0), 0);
  return {
    klik: (d.affiliates[kode] && d.affiliates[kode].klik) || 0,
    order: mine.filter(o => o.status !== 'batal').length,
    menunggu: mine.filter(o => o.status === 'menunggu').length,
    saldo: sum('disetujui'),
    dibayar: sum('dibayar')
  };
}
const publicAff = a => ({kode: a.kode, nama: a.nama, status: a.status, createdAt: a.createdAt});

// ---------- Publik ----------
// Pengaturan publik: link grup Telegram hanya untuk affiliate yang sudah masuk.
export async function settings() { const {telegram, tgChat, ...pub} = (await readAll()).settings; return pub; }

// Link undangan grup Telegram: https://t.me/+xxxx, https://t.me/joinchat/xxxx, atau https://t.me/namagrup
export function cleanTelegram(v) {
  let s = String(v || '').trim();
  if (!s) return '';
  if (/^@?[A-Za-z0-9_]{5,32}$/.test(s)) s = 'https://t.me/' + s.replace(/^@/, '');
  s = s.replace(/^(https?:\/\/)?(www\.)?(t\.me|telegram\.me)\//i, 'https://t.me/');
  return /^https:\/\/t\.me\/(\+|joinchat\/)?[A-Za-z0-9_-]{4,64}$/.test(s) ? s : null;
}

export async function daftar({nama, wa, pin, kode}) {
  nama = str(nama, 60); wa = normWa(wa); pin = String(pin || '');
  if (nama.length < 2) throw new Error('Isi nama kamu.');
  if (!wa) throw new Error('Nomor WhatsApp tidak valid. Contoh: 081234567890');
  if (!/^\d{6}$/.test(pin)) throw new Error('PIN harus 6 angka.');
  const d = await readAll();
  if (Object.values(d.affiliates).some(a => a.wa === wa)) throw new Error('Nomor WhatsApp ini sudah terdaftar. Masuk dengan kode affiliate kamu.');
  if (Object.keys(d.affiliates).length >= 5000) throw new Error('Pendaftaran sedang ditutup.');
  let k = normKode(kode);
  if (k) {
    if (!validKode(k)) throw new Error('Kode hanya huruf/angka, 3–12 karakter.');
    if (RESERVED.has(k) || d.affiliates[k]) throw new Error('Kode ' + k + ' sudah dipakai. Coba kode lain.');
  } else {
    const base = (normKode(nama).replace(/\d/g, '') || 'VX').slice(0, 6);
    do { k = base + String(randomInt(10, 100)); } while (d.affiliates[k] || RESERVED.has(k));
  }
  const a = {kode: k, nama, wa, pin: hashPin(pin), status: 'aktif', klik: 0, createdAt: new Date().toISOString()};
  d.affiliates[k] = a;
  await writeAll(d);
  return publicAff(a);
}

export async function masuk({kode, pin}) {
  const k = normKode(kode);
  const d = await readAll();
  const a = d.affiliates[k];
  if (!a || !checkPin(String(pin || ''), a.pin)) throw new Error('Kode affiliate atau PIN salah.');
  const orders = d.orders.filter(o => o.kode === k)
    .sort((x, y) => String(y.createdAt).localeCompare(String(x.createdAt))).slice(0, 200)
    .map(o => ({noOrder: o.noOrder, produk: o.produk, total: o.status === 'menunggu' ? 0 : o.total, komisi: o.komisi, status: o.status, createdAt: o.createdAt}));
  return {affiliate: publicAff(a), stats: stats(k, d), orders, settings: d.settings};
}

// Kode masih aktif? Dipakai sebelum mencatat klik/order.
export async function aktif(kode) {
  const k = normKode(kode);
  if (!validKode(k)) return false;
  const a = (await readAll()).affiliates[k];
  return !!(a && a.status === 'aktif');
}

export async function klik(kode) {
  const k = normKode(kode);
  if (!validKode(k)) return false;
  const d = await readAll();
  const a = d.affiliates[k];
  if (!a || a.status !== 'aktif') return false;
  a.klik = (a.klik || 0) + 1;
  await writeAll(d);
  return true;
}

// Dari teks ringkasan WhatsApp, ambil no. order & produk saja (tanpa data pribadi pelanggan).
export function ringkas(text) {
  const t = String(text || '');
  const no = (t.match(/No\.?\s*Order\s*:\s*([A-Z0-9-]{3,30})/i) || [])[1] || '';
  let produk = (t.match(/^\s*Produk\s*:\s*(.+)$/im) || [])[1] || '';
  if (!produk) {
    const head = t.split('\n').map(s => s.trim()).find(s => s && !/^no\.?\s*order/i.test(s)) || '';
    produk = /^[A-Z0-9 —–&\/.-]{6,}$/.test(head) ? head : 'Chat WhatsApp';
  }
  const ukuran = (t.match(/^\s*Ukuran\s*:\s*(.+)$/im) || [])[1] || '';
  return {noOrder: no.toUpperCase(), produk: str(produk + (ukuran && !/konsultasi/i.test(ukuran) ? ' · ' + ukuran : ''), 120)};
}

// Pengunjung dari link affiliate menekan tombol WhatsApp → catat sebagai order "menunggu".
export async function lead({kode, text, page}) {
  const k = normKode(kode);
  if (!validKode(k)) return null;
  const d = await readAll();
  const a = d.affiliates[k];
  if (!a || a.status !== 'aktif') return null;
  const {noOrder, produk} = ringkas(text);
  const now = Date.now();
  // Abaikan dobel klik: no. order sama, atau produk sama dari kode sama dalam 30 menit.
  const dup = d.orders.find(o => o.kode === k && ((noOrder && o.noOrder === noOrder) || (!noOrder && !o.noOrder && o.produk === produk && now - Date.parse(o.createdAt) < 30 * 60e3)));
  if (dup) return dup;
  if (d.orders.length >= 20000) d.orders = d.orders.filter(o => o.status !== 'batal').slice(-15000);
  const o = {id: randomBytes(6).toString('hex'), kode: k, noOrder, produk, sumber: 'website ' + (str(page, 70) || '/'), total: 0, komisi: 0, status: 'menunggu', createdAt: new Date(now).toISOString(), updatedAt: new Date(now).toISOString()};
  d.orders.push(o);
  await writeAll(d);
  return o;
}

// ---------- Admin ----------
export async function adminList() {
  const d = await readAll();
  const affiliates = Object.values(d.affiliates)
    .map(a => ({kode: a.kode, nama: a.nama, wa: a.wa, status: a.status, createdAt: a.createdAt, ...stats(a.kode, d)}))
    .sort((x, y) => String(y.createdAt).localeCompare(String(x.createdAt)));
  const orders = [...d.orders].sort((x, y) => String(y.createdAt).localeCompare(String(x.createdAt))).slice(0, 1000);
  return {settings: d.settings, affiliates, orders};
}

export async function adminSettings({komisi, minCair, hari, telegram, tgChat}) {
  const d = await readAll();
  const tg = telegram === undefined ? d.settings.telegram : cleanTelegram(telegram);
  if (tg === null) throw new Error('Link Telegram tidak valid. Contoh: https://t.me/+AbCdEf123');
  const chat = tgChat === undefined ? (d.settings.tgChat || '') : String(tgChat || '').trim();
  if (chat && !/^-?\d{5,20}$/.test(chat)) throw new Error('ID grup Telegram tidak valid (contoh: -1001234567890).');
  const k = Number(komisi), m = money(minCair), h = Math.floor(Number(hari));
  if (!(k >= 0 && k <= 50)) throw new Error('Komisi harus 0–50%.');
  if (!(h >= 1 && h <= 365)) throw new Error('Masa berlaku link 1–365 hari.');
  d.settings = {komisi: Math.round(k * 10) / 10, minCair: m, hari: h, telegram: tg || '', tgChat: chat};
  await writeAll(d);
  return d.settings;
}

// Ubah status / total satu order. Komisi dihitung dari total × persen komisi saat disetujui.
export async function adminOrder({id, status, total, komisi}) {
  const d = await readAll();
  const o = d.orders.find(x => x.id === id);
  if (!o) throw new Error('Order tidak ditemukan.');
  if (status != null && !STATUS.includes(status)) throw new Error('Status tidak dikenal.');
  const sebelum = o.status;
  const totalBaru = total != null && total !== '';
  if (totalBaru) o.total = money(total);
  if (status) {
    if ((status === 'disetujui' || status === 'dibayar') && !o.total) throw new Error('Isi total belanja dulu sebelum menyetujui.');
    if (status === 'dibayar' && o.status !== 'dibayar') o.dibayarAt = new Date().toISOString();
    o.status = status;
  }
  if (komisi != null && komisi !== '') o.komisi = money(komisi);
  else if ((o.status === 'disetujui' || o.status === 'dibayar') && (totalBaru || !o.komisi)) o.komisi = Math.round(o.total * d.settings.komisi / 100);
  o.updatedAt = new Date().toISOString();
  await writeAll(d);
  return {...o, sebelum};
}

// Order dari luar website (Shopee, offline) yang memakai kode affiliate.
export async function adminAddOrder({kode, noOrder, produk, total}) {
  const k = normKode(kode);
  const d = await readAll();
  if (!d.affiliates[k]) throw new Error('Kode affiliate tidak terdaftar.');
  const t = money(total);
  if (!t) throw new Error('Isi total belanja.');
  const now = new Date().toISOString();
  const o = {id: randomBytes(6).toString('hex'), kode: k, noOrder: str(noOrder, 30).toUpperCase(), produk: str(produk, 120) || 'Order manual', sumber: 'manual', total: t, komisi: Math.round(t * d.settings.komisi / 100), status: 'disetujui', createdAt: now, updatedAt: now};
  d.orders.push(o);
  await writeAll(d);
  return o;
}

// Tandai semua komisi "disetujui" milik satu affiliate sebagai sudah dibayar.
export async function adminBayar(kode) {
  const k = normKode(kode);
  const d = await readAll();
  const now = new Date().toISOString();
  let n = 0, total = 0;
  for (const o of d.orders) if (o.kode === k && o.status === 'disetujui') { o.status = 'dibayar'; o.dibayarAt = now; o.updatedAt = now; n++; total += o.komisi || 0; }
  if (!n) throw new Error('Tidak ada komisi yang perlu dibayar.');
  await writeAll(d);
  return {jumlah: n, total};
}

export async function adminAffiliate({kode, status, pin}) {
  const k = normKode(kode);
  const d = await readAll();
  const a = d.affiliates[k];
  if (!a) throw new Error('Kode affiliate tidak terdaftar.');
  if (status) { if (!['aktif', 'nonaktif'].includes(status)) throw new Error('Status tidak dikenal.'); a.status = status; }
  if (pin != null && pin !== '') { if (!/^\d{6}$/.test(String(pin))) throw new Error('PIN harus 6 angka.'); a.pin = hashPin(pin); }
  await writeAll(d);
  return {kode: a.kode, status: a.status};
}

export async function adminHapus(kode) {
  const k = normKode(kode);
  const d = await readAll();
  if (!d.affiliates[k]) return false;
  delete d.affiliates[k];
  d.orders = d.orders.filter(o => o.kode !== k);
  await writeAll(d);
  return true;
}
