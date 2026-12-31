// Baca/tulis satu file JSON di Vercel Blob dengan aman dari tulisan bersamaan (ifMatch).
// Nama file harus rahasia/acak karena store bisa bersifat public.
export class Sibuk extends Error { constructor() { super('Data sedang diperbarui. Coba lagi sebentar.'); this.status = 503; } }
const blob = () => import('@vercel/blob');
const norm = e => String(e || '').replace(/^W\//, '').replace(/"/g, '');
const tidur = ms => new Promise(r => setTimeout(r, ms));
const cache = new Map(); // file -> {etag, teks}
const ingat = (file, isi) => { if (cache.size > 200) cache.clear(); isi ? cache.set(file, isi) : cache.delete(file); };
export const memori = new Map(); // tes lokal (VOLTIX_PESANAN_MEMORY=1)

// Store public dibaca lewat CDN yang bisa menyajikan isi lama untuk nama file yang sama. Karena itu setiap versi juga
// disimpan sebagai salinan dengan nama dari etag-nya: head() (langsung dari API) memberi etag terbaru, lalu salinan versi itu yang dibaca.
const salinan = (file, etag) => file.replace(/\.json$/, '') + '-v' + norm(etag).replace(/[^\w-]/g, '').slice(0, 64) + '.json';
export async function baca(file, harusBaru = false) { // -> {data|null, etag}
  if (process.env.VOLTIX_PESANAN_MEMORY) return {data: memori.has(file) ? JSON.parse(memori.get(file)) : null, etag: null};
  const B = await blob();
  let lama = null;
  for (let i = 0; i < 6; i++) {
    if (i) await tidur(250 * i);
    let h;
    try { h = await B.head(file); } catch (e) { if (e instanceof B.BlobNotFoundError || (e && e.name === 'BlobNotFoundError')) return {data: null, etag: null}; throw e; }
    const c = cache.get(file), jadi = teks => { ingat(file, {etag: norm(h.etag), teks}); return {data: JSON.parse(teks), etag: h.etag}; };
    if (c && c.etag === norm(h.etag)) return {data: JSON.parse(c.teks), etag: h.etag};
    const opsi = {access: /\.private\.blob\./.test(h.url) ? 'private' : 'public', useCache: false, headers: {'accept-encoding': 'identity'}};
    const v = await B.get(salinan(file, h.etag), opsi);
    if (v) return jadi(await new Response(v.stream).text());
    // Salinan belum ada (data dari versi lama atau sedang ditulis): pakai file utama hanya kalau terbukti versi terbaru.
    const r = await B.get(file, opsi);
    if (!r) continue;
    lama = await new Response(r.stream).text();
    if (norm(r.blob.etag) === norm(h.etag) || (Buffer.byteLength(lama) === h.size && Math.abs(new Date(r.blob.uploadedAt) - new Date(h.uploadedAt)) < 2000)) return jadi(lama);
  }
  if (harusBaru || lama === null) throw new Sibuk();
  return {data: JSON.parse(lama), etag: null};
}
const bentrok = e => e && (e.name === 'BlobPreconditionFailedError' || /precondition|etag|already exists/i.test(String(e.message)));
async function tulis(file, data, etag) {
  const teks = JSON.stringify(data);
  if (process.env.VOLTIX_PESANAN_MEMORY) { memori.set(file, teks); return; }
  const B = await blob(), opsi = {contentType: 'application/json', addRandomSuffix: false, cacheControlMaxAge: 60, ...(etag ? {allowOverwrite: true, ifMatch: etag} : {allowOverwrite: false})};
  let akhir;
  for (const access of ['private', 'public']) {
    try {
      const r = await B.put(file, teks, {...opsi, access}); ingat(file, r.etag ? {etag: norm(r.etag), teks} : null);
      try { // gagal di sini tidak merusak data: pembaca memakai file utama
        if (r.etag) await B.put(salinan(file, r.etag), teks, {contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, access});
        if (r.etag && etag && norm(etag) !== norm(r.etag)) await B.del(salinan(file, etag));
      } catch (e) { console.error('blob salinan', e && e.name); }
      return;
    }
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
  const B = await blob();
  try { const h = await B.head(file); await B.del([file, salinan(file, h.etag)]); } catch (e) { if (!(e instanceof B.BlobNotFoundError)) throw e; }
  ingat(file, null);
}
