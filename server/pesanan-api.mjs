// Jadwal pesanan banner, dilayani lewat /api/recent-orders?pesanan=1 (paket Vercel gratis dibatasi 12 fungsi).
//  GET                  -> tanggal yang bisa dipilih (publik, tanpa data pesanan)
//  GET  &id=<rahasia>   -> status satu pesanan (link milik pelanggan)
//  GET  &admin=1        -> semua pesanan + pengaturan (admin)
//  POST {action:'pesan'|'cek'|'pindah'}                       (publik)
//  POST {action:'simpan'|'ubah'|'hapus'|'atur'|'hari'}        (admin)
import * as I from './pesanan-inti.mjs';
import * as S from './pesanan-store.mjs';
const isAuthed = async r => (await import('./admin-store.mjs')).isAuthed(r);
const json = (data, status = 200, cache = 'no-store') => Response.json(data, {status, headers: {'Cache-Control': cache}});
const KANTOR = 'https://voltix-ai-office.vercel.app/api/telegram/order', SITUS = 'https://voltixprintingtng.vercel.app';

const hits = new Map(); // batas per IP per 10 menit (per instance)
function kebanyakan(request, jenis, maks) {
  const k = jenis + '|' + ((request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x'), kini = Date.now();
  if (hits.size > 5000) hits.clear();
  const h = hits.get(k); if (!h || kini - h.t > 600000) { hits.set(k, {n: 1, t: kini}); return false; }
  return ++h.n > maks;
}
// Kantor AI Voltix: nomor order dan laporan Telegram. Gagal di sini tidak membatalkan pesanan.
async function kantor(body) {
  if (!S.produksi()) return null;
  try { const r = await fetch(KANTOR, {method: 'POST', headers: {'content-type': 'text/plain', origin: SITUS}, body: JSON.stringify(body), signal: AbortSignal.timeout(4000)}); return r.ok ? await r.json() : null; } catch { return null; }
}
async function nomor(teks) {
  const no = String((await kantor({register: true, text: teks}))?.no || '');
  return /^[\w-]{4,30}$/.test(no) ? no : I.nomorCadangan();
}

export const pesananApi = {
  async fetch(request) {
    const url = new URL(request.url), q = url.searchParams;
    if (!['GET', 'POST'].includes(request.method)) return new Response(null, {status: 405, headers: {Allow: 'GET, POST'}});
    if (request.method === 'POST' && request.headers.get('origin') !== url.origin) return json({error: 'Permintaan tidak diizinkan.'}, 403);
    if (!S.siap()) return json({error: 'Penyimpanan Vercel Blob belum terhubung.'}, 503);
    try {
      if (request.method === 'GET') {
        if (q.has('admin')) return (await isAuthed(request)) ? json({...(await S.lihat()), hariIni: I.hariIni()}) : json({error: 'Silakan masuk sebagai admin.'}, 401);
        if (q.has('id')) return json({pesanan: I.publik(I.cariId(await S.lihat(), q.get('id')))});
        return json(I.ketersediaan(await S.lihat()), 200, q.has('segar') ? 'no-store' : 'public, max-age=0, s-maxage=20, stale-while-revalidate=40');
      }
      const raw = await request.text();
      if (raw.length > 6000) return json({error: 'Data terlalu panjang.'}, 413);
      let b; try { b = JSON.parse(raw || '{}'); } catch { return json({error: 'Data tidak valid.'}, 400); }
      if (!b || typeof b !== 'object') return json({error: 'Data tidak valid.'}, 400);

      if (b.action === 'pesan') {
        if (b.situs) return json({error: 'Permintaan tidak diizinkan.'}, 400); // kolom jebakan bot
        if (kebanyakan(request, 'pesan', 6)) return json({error: 'Terlalu banyak pesanan dari perangkat ini. Hubungi admin lewat WhatsApp ya.'}, 429);
        const coba = I.pesan(I.rapikan(JSON.parse(JSON.stringify(await S.lihat()))), b, ''); // periksa dulu sebelum meminta nomor order
        const no = await nomor(I.teksWa(coba));
        const {hasil: o} = await S.ubahData(d => I.pesan(d, b, no));
        await kantor({text: I.teksWa(o), label: 'Jadwal pesanan banner', page: '/pesan-banner'});
        return json({pesanan: I.publik(o), teks: I.teksWa(o)});
      }
      if (b.action === 'cek') {
        if (kebanyakan(request, 'cek', 15)) return json({error: 'Terlalu banyak percobaan. Coba lagi 10 menit lagi.'}, 429);
        return json({pesanan: I.publik(I.cari(await S.lihat(), b.no, b.wa))});
      }
      if (b.action === 'pindah') {
        if (kebanyakan(request, 'pindah', 10)) return json({error: 'Terlalu sering ganti tanggal. Hubungi admin lewat WhatsApp ya.'}, 429);
        let lama; const {hasil: o} = await S.ubahData(d => { lama = I.cariId(d, b.id).tgl; return I.pindah(d, b.id, b.tgl); });
        if (lama !== o.tgl) await kantor({text: `Ganti jadwal pesanan ${o.no.replace(/-/g, ' ')}\nNama: ${o.nama}\nDari: ${I.tglPanjang(lama)}\nMenjadi: ${I.tglPanjang(o.tgl)}`, label: 'Pelanggan ganti tanggal', page: '/pesan-banner'});
        return json({pesanan: I.publik(o)});
      }

      if (!(await isAuthed(request))) return json({error: 'Sesi berakhir. Silakan masuk lagi.'}, 401);
      const kerja = {
        simpan: d => I.simpan(d, b, I.nomorCadangan()), ubah: d => I.ubah(d, b), hapus: d => I.hapus(d, b.id),
        atur: d => I.atur(d, b.atur && typeof b.atur === 'object' ? b.atur : {}), hari: d => I.hari(d, b.tgl, b.tutup === true)
      };
      if (!Object.hasOwn(kerja, b.action)) return json({error: 'Aksi tidak dikenal.'}, 400);
      const {hasil, data} = await S.ubahData(kerja[b.action]);
      return json({ok: true, hasil, ...data, hariIni: I.hariIni()});
    } catch (e) {
      if (e instanceof I.Salah) return json({error: e.message}, e.status);
      console.error('pesanan', e && e.name, e && e.message);
      return json({error: 'Jadwal belum bisa dibuka. Coba lagi sebentar.'}, 500);
    }
  }
};
