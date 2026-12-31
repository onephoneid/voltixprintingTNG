// Baca/tulis satu file JSON di Vercel Blob dengan aman dari tulisan bersamaan (ifMatch).
// Nama file harus rahasia/acak karena store bisa bersifat public.
export class Sibuk extends Error { constructor() { super('Data sedang diperbarui. Coba lagi sebentar.'); this.status = 503; } }
const blob = () => import('@vercel/blob');
const norm = e => String(e || '').replace(/^W\//, '').replace(/"/g, '');
const tidur = ms => new Promise(r => setTimeout(r, ms));
const cache = new Map(); // file -> {etag, teks}
const ingat = (file, isi) => { if (cache.size > 200) cache.clear(); isi ? cache.set(file, isi) : cache.delete(file); };
export const memori = new Map(); // tes lokal (VOLTIX_PESANAN_MEMORY=1)

export async function baca(file, harusBaru = false) { // -> {data|null, etag}
  if (process.env.VOLTIX_PESANAN_MEMORY) return {data: memori.has(file) ? JSON.parse(memori.get(file)) : null, etag: null};
  const B = await blob();
  let h;
  try { h = await B.head(file); } catch (e) { if (e instanceof B.BlobNotFoundError || (e && e.name === 'BlobNotFoundError')) return {data: null, etag: null}; throw e; }
  const c = cache.get(file);
  if (c && c.etag === norm(h.etag)) return {data: JSON.parse(c.teks), etag: h.etag};
  const access = /\.private\.blob\./.test(h.url) ? 'private' : 'public';
  let teks = null;
  for (let i = 0; i < 4; i++) {
    if (i) await tidur(300 * i);
    // Store public dibaca lewat CDN: alamat diberi versi, lalu isinya dicocokkan dengan versi terbaru.
    const r = await B.get(access === 'public' ? `${h.url}?v=${encodeURIComponent(norm(h.etag))}${i ? '-' + i : ''}` : file, {access, useCache: false, headers: {'accept-encoding': 'identity'}});
    if (!r) continue;
    teks = await new Response(r.stream).text();
    if (norm(r.blob.etag) === norm(h.etag) || (Buffer.byteLength(teks) === h.size && Math.abs(new Date(r.blob.uploadedAt) - new Date(h.uploadedAt)) < 2000)) { ingat(file, {etag: norm(h.etag), teks}); return {data: JSON.parse(teks), etag: h.etag}; }
  }
  if (harusBaru || teks === null) throw new Sibuk();
  return {data: JSON.parse(teks), etag: null};
}
const bentrok = e => e && (e.name === 'BlobPreconditionFailedError' || /precondition|etag|already exists/i.test(String(e.message)));
async function tulis(file, data, etag) {
  const teks = JSON.stringify(data);
  if (process.env.VOLTIX_PESANAN_MEMORY) { memori.set(file, teks); return; }
  const B = await blob(), opsi = {contentType: 'application/json', addRandomSuffix: false, cacheControlMaxAge: 60, ...(etag ? {allowOverwrite: true, ifMatch: etag} : {allowOverwrite: false})};
  let akhir;
  for (const access of ['private', 'public']) {
    try { const r = await B.put(file, teks, {...opsi, access}); ingat(file, r.etag ? {etag: norm(r.etag), teks} : null); return; }
    catch (e) { akhir = e; if (bentrok(e) || !/private|public|access/i.test(String(e && e.message))) throw e; }
  }
  throw akhir;
}
// fn(data|null) mengembalikan {data, hasil}. Diulang dengan data terbaru kalau ada yang menulis lebih dulu.
export async function ubah(file, fn) {
  for (let i = 0; i < 5; i++) {
    const {data, etag} = await baca(file, true), r = await fn(data);
    try { await tulis(file, r.data, etag); return r; }
    catch (e) { if (!bentrok(e)) throw e; ingat(file, null); await tidur(120 + Math.random() * 300 * (i + 1)); }
  }
  throw new Sibuk();
}
export async function buang(file) {
  if (process.env.VOLTIX_PESANAN_MEMORY) { memori.delete(file); return; }
  await (await blob()).del(file); ingat(file, null);
}
