// Unggah hasil Studio Desain (/desain) → Vercel Blob, lalu link-nya ikut di ringkasan WhatsApp.
const MAX_BYTES = 3.2 * 1024 * 1024;
const LIMIT = 30, WINDOW = 60 * 60 * 1000; // per IP per instance
const hits = new Map();
const json = (data, status = 200) => Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});
const ipOf = r => (r.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
const isPng = b => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const isJpeg = b => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

export default {
  async fetch(request) {
    if (request.method !== 'POST') return Response.json({error: 'Gunakan POST.'}, {status: 405, headers: {Allow: 'POST'}});
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) return json({error: 'Permintaan tidak diizinkan.'}, 403);
    const ip = ipOf(request), now = Date.now();
    const h = (hits.get(ip) || []).filter(t => now - t < WINDOW);
    if (h.length >= LIMIT) return json({error: 'Terlalu banyak unggahan. Coba lagi nanti.'}, 429);
    const raw = await request.text();
    if (raw.length > 4.4 * 1024 * 1024) return json({error: 'File desain terlalu besar.'}, 413);
    let body; try { body = JSON.parse(raw || '{}'); } catch { return json({error: 'Data tidak valid.'}, 400); }
    const type = body && body.type;
    if (type !== 'image/png' && type !== 'image/jpeg') return json({error: 'Format desain harus PNG atau JPG.'}, 400);
    const buf = Buffer.from(String(body.data || ''), 'base64');
    if (!buf.length || buf.length > MAX_BYTES) return json({error: 'Ukuran file desain maksimal 3 MB.'}, 413);
    if (type === 'image/png' ? !isPng(buf) : !isJpeg(buf)) return json({error: 'Isi file bukan gambar yang valid.'}, 400);
    if (!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID)) return json({error: 'Penyimpanan desain belum aktif.'}, 503);
    h.push(now); hits.set(ip, h);
    try {
      const {saveDesign} = await import('../server/admin-store.mjs'); // dimuat saat perlu saja
      const saved = await saveDesign(buf, type);
      return json({ok: true, url: saved.url});
    } catch (e) {
      return json({error: 'Gagal menyimpan desain.'}, 500);
    }
  }
};
