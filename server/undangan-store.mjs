// Undangan digital buatan pelanggan (self-service), disimpan di Vercel Blob.
// Satu file JSON per undangan: undangan/<id>.json. Foto disimpan lewat saveImage (folder uploads/).
// Pelanggan memegang "kunci edit" (acak); yang disimpan hanya hash-nya.
import {createHash, randomBytes, timingSafeEqual} from 'node:crypto';
import {put, get, list, del} from '@vercel/blob';
import {publik, rapikan} from './kamera-fase.mjs';
import {simpanBukti} from './bukti.mjs';

export const PAKET = {basic: {name: 'Basic', price: 20000}, premium: {name: 'Premium', price: 39000}, spesial: {name: 'Spesial', price: 59000}};
export const storageReady = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);

const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/[ \t]+/g, ' ').trim().slice(0, n);
const text = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f<>]/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const hash = v => createHash('sha256').update(String(v)).digest('hex');
const same = (a, b) => { const x = Buffer.from(hash(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
export const validId = id => /^[a-z0-9]{6,12}$/.test(String(id || ''));
const fileOf = id => `undangan/${id}.json`;
const slugFile = slug => `undangan-slug/${slug}.json`;
const RESERVED = ['admin', 'api', 'buat', 'baru', 'contoh', 'voltix', 'undangan', 'test'];
export const validSlug = s => /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(String(s || '')) && !/--/.test(s) && !RESERVED.includes(s);
export const slugify = v => String(v || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');

function normWa(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '62' + d.slice(1); else if (d.startsWith('8')) d = '62' + d;
  return /^62\d{8,13}$/.test(d) ? d : '';
}
const okAudio = u => u === '' || /^https:\/\/[a-z0-9-]+\.(public|private)\.blob\.vercel-storage\.com\/uploads\/ud-musik-[\w.\-]+\.(mp3|m4a|ogg)$/i.test(u) || /^\/api\/media\?p=uploads%2Fud-musik-[\w.\-]+\.(mp3|m4a|ogg)$/i.test(u);
const okPhoto = u => u === '' || /^https:\/\/[a-z0-9-]+\.(public|private)\.blob\.vercel-storage\.com\/uploads\/[\w.\-]+$/i.test(u) || /^\/api\/media\?p=uploads%2F[\w.\-]+$/i.test(u);

// Bersihkan isian pelanggan.
const tgl = v => /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
const jam = v => /^\d{2}:\d{2}$/.test(v) ? v : '';
const okMaps = m => /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)[^\s"'<>]*$/i.test(m) ? m : '';
export function cleanNikah(d, themes) {
  d = d && typeof d === 'object' ? d : {};
  const paket = PAKET[d.paket] ? d.paket : 'premium';
  return {
    jenis: 'nikah', paket,
    tema: themes.includes(d.tema) ? d.tema : themes[0],
    pria: str(d.pria, 30) || 'Mempelai Pria', priaLengkap: str(d.priaLengkap, 60), ortuPria: text(d.ortuPria, 120),
    wanita: str(d.wanita, 30) || 'Mempelai Wanita', wanitaLengkap: str(d.wanitaLengkap, 60), ortuWanita: text(d.ortuWanita, 120),
    quote: text(d.quote, 400), quoteSumber: str(d.quoteSumber, 60),
    akadTanggal: tgl(d.akadTanggal), akadMulai: jam(d.akadMulai), akadSelesai: jam(d.akadSelesai), akadTempat: str(d.akadTempat, 80), akadAlamat: text(d.akadAlamat, 200),
    resepsiTanggal: tgl(d.resepsiTanggal), resepsiMulai: jam(d.resepsiMulai), resepsiSelesai: jam(d.resepsiSelesai), resepsiTempat: str(d.resepsiTempat, 80), resepsiAlamat: text(d.resepsiAlamat, 200),
    maps: okMaps(str(d.maps, 400)),
    waRsvp: normWa(d.waRsvp), pemesan: str(d.pemesan, 60), waPemesan: normWa(d.waPemesan),
    foto: paket === 'basic' ? '' : (okPhoto(str(d.foto, 400)) ? str(d.foto, 400) : ''),
    musik: paket !== 'basic' && d.musik !== false,
    musikUrl: paket === 'basic' ? '' : (okAudio(str(d.musikUrl, 400)) ? str(d.musikUrl, 400) : ''),
    arab: d.arab !== false,
    karakter: ['modern', 'hijab', 'none'].includes(d.karakter) ? d.karakter : 'modern',
    fotoPria: paket === 'basic' ? '' : (okPhoto(str(d.fotoPria, 400)) ? str(d.fotoPria, 400) : ''),
    fotoWanita: paket === 'basic' ? '' : (okPhoto(str(d.fotoWanita, 400)) ? str(d.fotoWanita, 400) : ''),
    igPria: str(d.igPria, 40).replace(/^@/, '').replace(/[^A-Za-z0-9._]/g, ''),
    igWanita: str(d.igWanita, 40).replace(/^@/, '').replace(/[^A-Za-z0-9._]/g, ''),
    mapsAkad: okMaps(str(d.mapsAkad, 400)), mapsResepsi: okMaps(str(d.mapsResepsi, 400)),
    bank1: str(d.bank1, 30), rek1: str(d.rek1, 30).replace(/[^0-9 \-]/g, ''), an1: str(d.an1, 60),
    bank2: str(d.bank2, 30), rek2: str(d.rek2, 30).replace(/[^0-9 \-]/g, ''), an2: str(d.an2, 60),
    alamatKado: text(d.alamatKado, 200),
    // dipakai admin & usulan link
    nama: (str(d.wanita, 30) || 'Wanita') + ' & ' + (str(d.pria, 30) || 'Pria'),
    tanggal: tgl(d.akadTanggal) || tgl(d.resepsiTanggal),
    tempat: str(d.resepsiTempat, 80) || str(d.akadTempat, 80)
  };
}
export function cleanUcapan(d, themes, occasionOf) {
  d = d && typeof d === 'object' ? d : {};
  const paket = PAKET[d.paket] ? d.paket : 'premium';
  const tema = themes.includes(d.tema) ? d.tema : themes[0];
  const num = (v, max) => Math.max(0, Math.min(max, Math.round(Number(String(v).replace(/[^0-9]/g, '')) || 0)));
  const mn = num(d.nominalMin, 100000000), mx = Math.max(mn, num(d.nominalMax, 100000000));
  return {
    jenis: 'ucapan', paket, tema, occasion: occasionOf(tema),
    judul: str(d.judul, 50), sub: str(d.sub, 70), pesan: text(d.pesan, 600), dari: str(d.dari, 60),
    foto: paket === 'basic' ? '' : (okPhoto(str(d.foto, 400)) ? str(d.foto, 400) : ''),
    amplopAktif: paket !== 'basic' && d.amplopAktif === true, amplopMode: ['acak', 'dana'].includes(d.amplopMode) ? d.amplopMode : 'tetap',
    danaKaget: /^https:\/\/link\.dana\.id\/[A-Za-z0-9_\-\/?=&.%]{3,200}$/.test(str(d.danaKaget, 240)) ? str(d.danaKaget, 240) : '',
    nominal: num(d.nominal, 100000000), nominalMin: mn, nominalMax: mx, amplopPesan: text(d.amplopPesan, 200),
    waPengirim: normWa(d.waPengirim), pemesan: str(d.pemesan, 60), waPemesan: normWa(d.waPemesan),
    musik: paket !== 'basic' && d.musik !== false,
    musikUrl: paket === 'basic' ? '' : (okAudio(str(d.musikUrl, 400)) ? str(d.musikUrl, 400) : ''),
    // untuk admin & usulan link
    nama: str(d.dari, 60) || 'Kartu ucapan'
  };
}
export function cleanKhitan(d, themes) {
  d = d && typeof d === 'object' ? d : {};
  const paket = PAKET[d.paket] ? d.paket : 'premium';
  return {
    jenis: 'khitan', paket,
    tema: themes.includes(d.tema) ? d.tema : themes[0],
    nama: str(d.nama, 30) || 'Nama Anak', namaLengkap: str(d.namaLengkap, 60), usia: str(d.usia, 3).replace(/\D/g, ''), ortu: text(d.ortu, 140),
    quote: text(d.quote, 400), quoteSumber: str(d.quoteSumber, 60), arab: d.arab !== false,
    karakter: d.karakter === 'none' ? 'none' : 'koko',
    tanggal: tgl(d.tanggal), jamMulai: jam(d.jamMulai), jamSelesai: jam(d.jamSelesai), tempat: str(d.tempat, 80), alamat: text(d.alamat, 200),
    maps: okMaps(str(d.maps, 400)), waRsvp: normWa(d.waRsvp), pemesan: str(d.pemesan, 60), waPemesan: normWa(d.waPemesan),
    foto: paket === 'basic' ? '' : (okPhoto(str(d.foto, 400)) ? str(d.foto, 400) : ''),
    musik: paket !== 'basic' && d.musik !== false,
    musikUrl: paket === 'basic' ? '' : (okAudio(str(d.musikUrl, 400)) ? str(d.musikUrl, 400) : ''),
    bank1: str(d.bank1, 30), rek1: str(d.rek1, 30).replace(/[^0-9 \-]/g, ''), an1: str(d.an1, 60),
    bank2: str(d.bank2, 30), rek2: str(d.rek2, 30).replace(/[^0-9 \-]/g, ''), an2: str(d.an2, 60),
    alamatKado: text(d.alamatKado, 200)
  };
}
// Album Kamera Tamu tanpa undangan (halaman /kamera-tamu).
export const ACARA = ['ultah', 'nikah', 'khitan', 'wisuda', 'lainnya'];
export function cleanAlbum(d) {
  d = d && typeof d === 'object' ? d : {};
  return {
    jenis: 'album', paket: d.paket === 'spesial' ? 'spesial' : 'premium', acara: ACARA.includes(d.acara) ? d.acara : 'lainnya', nama: str(d.nama, 50),
    tanggal: tgl(d.tanggal), jamMulai: jam(d.jamMulai), jamSelesai: jam(d.jamSelesai), pemesan: str(d.pemesan, 60), waPemesan: normWa(d.waPemesan)
  };
}
export function cleanData(d, themes) {
  d = d && typeof d === 'object' ? d : {};
  const paket = PAKET[d.paket] ? d.paket : 'premium';
  const maps = str(d.maps, 400);
  return {
    paket,
    tema: themes.includes(d.tema) ? d.tema : themes[0],
    nama: str(d.nama, 40) || 'Nama Anak',
    usia: str(d.usia, 3).replace(/\D/g, ''),
    judul: str(d.judul, 40) || 'Ulang Tahun',
    pesan: text(d.pesan, 300),
    dari: str(d.dari, 80),
    tanggal: /^\d{4}-\d{2}-\d{2}$/.test(d.tanggal) ? d.tanggal : '',
    jamMulai: /^\d{2}:\d{2}$/.test(d.jamMulai) ? d.jamMulai : '',
    jamSelesai: /^\d{2}:\d{2}$/.test(d.jamSelesai) ? d.jamSelesai : '',
    tempat: str(d.tempat, 80),
    alamat: text(d.alamat, 200),
    maps: /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)[^\s"'<>]*$/i.test(maps) ? maps : '',
    waRsvp: normWa(d.waRsvp),
    pemesan: str(d.pemesan, 60),
    waPemesan: normWa(d.waPemesan),
    foto: paket === 'basic' ? '' : (okPhoto(str(d.foto, 400)) ? str(d.foto, 400) : ''),
    musik: paket !== 'basic' && d.musik !== false
  };
}

async function readBlob(pathname) {
  for (const access of ['private', 'public']) {
    try { const r = await get(pathname, {access, useCache: false}); if (r) return JSON.parse(await new Response(r.stream).text()); }
    catch (e) { if (e && e.name === 'BlobNotFoundError') return null; }
  }
  return null;
}
async function writeBlob(pathname, data) {
  const opts = {contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60};
  let last;
  for (const access of ['private', 'public']) {
    try { await put(pathname, JSON.stringify(data), {...opts, access}); return; }
    catch (e) { last = e; if (!/private|public|access/i.test(String(e && e.message))) throw e; }
  }
  throw last;
}

// CDN store publik bisa memberi isi lama sampai 60 detik (useCache:false hanya berlaku untuk store privat).
// Maka setiap perubahan juga ditulis ke nama file baru, dan proses ubah membaca versi terbaru lewat list() yang selalu
// mutakhir. Tanpa ini, edit yang berdekatan bisa menimpa status lunas atau pengaturan kamera.
const versiDir = id => `undangan-versi/${id}/`;
async function bacaTerbaru(id) {
  const {blobs} = await list({prefix: versiDir(id), limit: 100});
  const p = blobs.map(b => b.pathname).sort().pop();
  return (p && await readBlob(p)) || readBlob(fileOf(id));
}
export async function simpan(rec) {
  const {blobs} = await list({prefix: versiDir(rec.id), limit: 100});
  await writeBlob(versiDir(rec.id) + Date.now().toString(36).padStart(9, '0') + '-' + randomBytes(3).toString('hex') + '.json', rec);
  await writeBlob(fileOf(rec.id), rec);
  await Promise.all(blobs.map(b => del(b.pathname).catch(() => {})));
}

const pub = r => r && {id: r.id, slug: r.status === 'lunas' ? (r.slug || '') : '', status: r.status, data: {...r.data, waPemesan: undefined, pemesan: undefined}, kamera: publik(r), updatedAt: r.updatedAt};

// Bisa dibuka dengan kode (sebelum/sesudah bayar) atau link nama (setelah lunas).
export async function getPublic(idOrSlug) {
  const k = String(idOrSlug || '').toLowerCase();
  return pub(await ambil(k));
}
// Catatan lengkap (hanya untuk server) dari kode atau link nama.
export async function ambil(idOrSlug, terbaru) {
  const k = String(idOrSlug || '').toLowerCase();
  if (validId(k)) { const r = await (terbaru ? bacaTerbaru(k) : readBlob(fileOf(k))); if (r) return r; }
  if (!validSlug(k)) return null;
  const ix = await readBlob(slugFile(k));
  if (!ix || !validId(ix.id)) return null;
  const r = await readBlob(fileOf(ix.id));
  return r && r.status === 'lunas' && r.slug === k ? r : null;
}
export const cocok = (key, keyHash) => same(key, keyHash);

export async function create(data, kamera) {
  let id;
  for (let i = 0; i < 5; i++) { id = randomBytes(6).toString('base64').replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 7); if (id.length === 7 && !(await readBlob(fileOf(id)))) break; }
  const key = randomBytes(18).toString('base64url');
  const now = new Date().toISOString();
  const rec = {id, keyHash: hash(key), status: 'menunggu', data, createdAt: now, updatedAt: now, ...(kamera ? {kamera: rapikan(kamera)} : {})};
  await writeBlob(fileOf(id), rec);
  return {id, key, rec: pub(rec)};
}

export async function update(id, key, data) {
  if (!validId(id)) throw new Error('Undangan tidak ditemukan.');
  const rec = await bacaTerbaru(id);
  if (!rec) throw new Error('Undangan tidak ditemukan.');
  if (!same(key, rec.keyHash)) throw new Error('Link edit tidak valid.');
  // setelah lunas, paket tidak bisa diganti sendiri (hubungi admin)
  if (data.jenis !== rec.data.jenis) throw new Error('Jenis undangan tidak bisa diganti.');
  if (rec.status === 'lunas' && data.paket !== rec.data.paket) { data.paket = rec.data.paket; if (data.paket === 'basic') { data.foto = ''; data.musik = false; } }
  rec.data = data; rec.updatedAt = new Date().toISOString();
  await simpan(rec);
  return pub(rec);
}

export async function checkKey(id, key, terbaru) {
  const rec = validId(id) ? await (terbaru ? bacaTerbaru(id) : readBlob(fileOf(id))) : null;
  return rec && same(key, rec.keyHash) ? {...pub(rec), data: rec.data, bukti: rec.bukti ? (rec.bukti.cek || 'baru') : ''} : null;
}

// ---------- admin ----------
export async function listAll() {
  const out = []; let cursor;
  do {
    const r = await list({prefix: 'undangan/', limit: 1000, cursor});
    const recs = await Promise.all(r.blobs.map(b => readBlob(b.pathname)));
    out.push(...recs.filter(Boolean).map(x => ({id: x.id, slug: x.slug || '', status: x.status, data: x.data, createdAt: x.createdAt, updatedAt: x.updatedAt, paidAt: x.paidAt || '', bukti: x.bukti ? {at: x.bukti.at, cek: x.bukti.cek || ''} : null})));
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
export async function setStatus(id, status, slug, bukti) {
  if (!validId(id) || !['menunggu', 'lunas'].includes(status)) throw new Error('Data tidak valid.');
  const rec = await bacaTerbaru(id);
  if (!rec) throw new Error('Undangan tidak ditemukan.');
  if (status === 'lunas') {
    slug = slugify(slug || rec.slug || (rec.data.jenis === 'nikah' ? rec.data.wanita + '-' + rec.data.pria : rec.data.jenis === 'khitan' ? 'khitan-' + rec.data.nama : rec.data.jenis === 'album' ? 'album-' + rec.data.nama : rec.data.jenis === 'ucapan' ? rec.data.occasion + '-' + rec.data.dari : rec.data.nama + (rec.data.usia ? '-' + rec.data.usia : '')));
    if (!validSlug(slug)) throw new Error('Link nama harus 3–40 huruf kecil/angka/strip, contoh: raka-6.');
    if (validId(slug) && slug !== id && (await readBlob(fileOf(slug)))) throw new Error('Link itu sudah dipakai. Coba nama lain.');
    const ix = await readBlob(slugFile(slug));
    if (ix && ix.id !== id) {
      const other = await readBlob(fileOf(ix.id));
      if (other && other.slug === slug) throw new Error('Link "' + slug + '" sudah dipakai undangan lain. Coba tambahkan angka, misalnya ' + slug + '-2.');
    }
    if (rec.slug && rec.slug !== slug) { try { await del(slugFile(rec.slug)); } catch (e) {} }
    await writeBlob(slugFile(slug), {id});
    rec.slug = slug;
  }
  rec.status = status; rec.paidAt = status === 'lunas' ? new Date().toISOString() : '';
  if (bukti) rec.bukti = bukti;                                                       // dari pelanggan: aktif dulu, dicek admin belakangan
  else if (rec.bukti) rec.bukti = status === 'lunas' ? {...rec.bukti, cek: 'cocok'} : {...rec.bukti, cek: 'tolak', tolak: (rec.bukti.tolak || 0) + 1};
  await simpan(rec);
  return rec;
}
export async function buktiCocok(id) {
  const rec = validId(id) ? await bacaTerbaru(id) : null;
  if (!rec || !rec.bukti) throw new Error('Bukti tidak ditemukan.');
  rec.bukti = {...rec.bukti, cek: 'cocok'}; await simpan(rec); return rec;
}
export async function letakBukti(id) { const rec = validId(id) ? await bacaTerbaru(id) : null; return rec && rec.bukti ? rec.bukti.p : ''; }

// Pelanggan mengunggah bukti transfer: undangan langsung aktif. Kalau buktinya pernah ditolak admin, bukti berikutnya menunggu dicek.
export async function terimaBukti(id, key, foto, asli) {
  const rec = validId(id) ? await bacaTerbaru(id) : null;
  if (!rec || !same(key, rec.keyHash)) throw new Error('Pesanan tidak ditemukan.');
  if (rec.status === 'lunas') return pub(rec);
  const bukti = {...(await simpanBukti('undangan:' + id, foto, asli)), cek: ''};
  if (rec.bukti && rec.bukti.tolak) { rec.bukti = {...bukti, tolak: rec.bukti.tolak}; await simpan(rec); return pub(rec); }
  const d = rec.data, dasar = (rec.slug || slugify(d.jenis === 'nikah' ? d.wanita + '-' + d.pria : d.jenis === 'khitan' ? 'khitan-' + d.nama : d.jenis === 'album' ? 'album-' + d.nama : d.jenis === 'ucapan' ? d.occasion + '-' + d.dari : d.nama + (d.usia ? '-' + d.usia : '')) || 'undangan').slice(0, 36).replace(/-+$/, '');
  for (const s of [dasar, ...Array.from({length: 8}, (_, i) => dasar + '-' + (i + 2)), 'undangan-' + id]) {
    if (!validSlug(s)) continue;
    try { return pub(await setStatus(id, 'lunas', s, bukti)); } catch (e) { if (!/sudah dipakai/.test(String(e && e.message))) throw e; }
  }
  throw new Error('Link undangan belum bisa dibuat. Coba lagi.');
}

// ---------- musik unggahan ----------
export async function saveAudio(buf, type) {
  const ext = {'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'm4a', 'audio/ogg': 'ogg'}[type];
  if (!ext) throw new Error('Format lagu harus MP3, M4A, atau OGG.');
  if (!buf.length || buf.length > 4.3 * 1024 * 1024) throw new Error('Ukuran lagu maksimal 4 MB.');
  const pathname = `uploads/ud-musik-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}.${ext}`;
  const ct = ext === 'mp3' ? 'audio/mpeg' : ext === 'm4a' ? 'audio/mp4' : 'audio/ogg';
  let last;
  for (const access of ['public', 'private']) {
    try { const r = await put(pathname, buf, {contentType: ct, access, addRandomSuffix: false, cacheControlMaxAge: 31536000}); return access === 'public' ? r.url : '/api/media?p=' + encodeURIComponent(pathname); }
    catch (e) { last = e; if (!/private|public|access/i.test(String(e && e.message))) throw e; }
  }
  throw last;
}

// ---------- buku tamu (ucapan) ----------
const ucFile = id => `undangan-ucapan/${id}.json`;
export async function listUcapan(id) {
  if (!validId(id)) return [];
  const r = await readBlob(ucFile(id));
  return Array.isArray(r) ? r : [];
}
export async function addUcapan(id, e) {
  if (!validId(id)) throw new Error('Undangan tidak ditemukan.');
  const rec = await readBlob(fileOf(id));
  if (!rec || !['ultah', 'nikah', 'khitan', 'ucapan'].includes(rec.data.jenis || 'ultah')) throw new Error('Undangan tidak ditemukan.');
  if (rec.data.paket === 'basic' && (rec.data.jenis || 'ultah') !== 'ultah') throw new Error('Buku tamu tidak tersedia di undangan ini.');
  const item = {
    nama: str(e.nama, 40), hadir: ['hadir', 'ragu', 'tidak'].includes(e.hadir) ? e.hadir : 'hadir',
    jumlah: Math.max(0, Math.min(10, parseInt(e.jumlah, 10) || 0)), pesan: text(e.pesan, 300), at: new Date().toISOString()
  };
  if (item.nama.length < 2) throw new Error('Isi nama dulu.');
  const list = await listUcapan(id);
  list.unshift(item);
  await writeBlob(ucFile(id), list.slice(0, 500));
  return item;
}
