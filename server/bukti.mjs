// Bukti transfer yang diunggah pelanggan (undangan digital & Nabung Nikah).
// Disimpan di berkas bernama acak dan hanya bisa dilihat admin lewat API, karena berisi data rekening pembayar.
import {createHash, randomBytes} from 'node:crypto';
import {put, get} from '@vercel/blob';

const sha = v => createHash('sha256').update(v).digest('hex');
async function tulis(p, data) {
  let gagal;
  for (const access of ['private', 'public']) {
    try { await put(p, JSON.stringify(data), {contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60, access}); return; }
    catch (e) { gagal = e; if (!/private|public|access/i.test(String(e && e.message))) throw e; }
  }
  throw gagal;
}
async function baca(p) {
  for (const access of ['private', 'public']) {
    try { const r = await get(p, {access, useCache: false}); if (r) return JSON.parse(await new Response(r.stream).text()); }
    catch (e) { if (e && e.name === 'BlobNotFoundError') return null; }
  }
  return null;
}
const JENIS = {jpeg: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff, png: b => b.readUInt32BE(0) === 0x89504e47, webp: b => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP'};

// pemilik: penanda pesanan, mis. "undangan:abc1234". Bukti yang sama tidak bisa dipakai untuk pesanan lain.
export async function simpanBukti(pemilik, foto, asli) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(foto || ''));
  if (!m) throw new Error('Unggah foto atau screenshot bukti transfer (JPG atau PNG).');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 3 * 1024 * 1024) throw new Error('Gambar buktinya terlalu besar. Maksimal 3 MB.');
  if (buf.length < 4000 || !JENIS[m[1]](buf)) throw new Error('Gambarnya tidak terbaca. Pakai screenshot bukti transfer yang utuh.');
  const tanda = [sha(buf)]; if (/^[0-9a-f]{64}$/.test(String(asli || ''))) tanda.push(asli);
  for (const t of tanda) { const x = await baca(`bukti-tanda/${t}.json`); if (x && x.pemilik !== pemilik) throw new Error('Bukti ini sudah dipakai untuk pesanan lain. Unggah bukti transfer yang baru.'); }
  const p = `bukti-bayar/${Date.now().toString(36)}-${randomBytes(16).toString('hex')}.json`, at = new Date().toISOString();
  await tulis(p, {type: 'image/' + m[1], b64: m[2], pemilik, at});
  for (const t of tanda) await tulis(`bukti-tanda/${t}.json`, {pemilik, at});
  return {p, at};
}
export async function gambarBukti(p) {
  const x = /^bukti-bayar\/[a-z0-9]+-[0-9a-f]{32}\.json$/.test(String(p || '')) ? await baca(p) : null;
  if (!x) return Response.json({error: 'Bukti tidak ditemukan.'}, {status: 404});
  return new Response(Buffer.from(x.b64, 'base64'), {headers: {'Content-Type': x.type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline'}});
}
