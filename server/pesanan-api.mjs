// Jadwal pesanan banner, dilayani lewat /api/recent-orders?pesanan=1 (paket Vercel gratis dibatasi 12 fungsi).
//  GET                  -> tanggal yang bisa dipilih (publik, tanpa data pesanan)
//  GET  &id=<rahasia>   -> status satu pesanan (link milik pelanggan)
//  GET  &foto=<id>/<nama> -> foto pelanggan / desain (butuh id rahasia)
//  GET  &lacak=<rahasia> -> perjalanan paket dari kurir
//  GET  &admin=1        -> semua pesanan + pengaturan (admin)
//  POST {action:'pesan'|'cek'|'pindah'|'batal'|'foto'|'jawab'|'ongkir'}  (publik)
//  POST {action:'simpan'|'ubah'|'hapus'|'atur'|'hari'|'desain'|'kirim'} (admin)
import * as I from './pesanan-inti.mjs';
import * as S from './pesanan-store.mjs';
import {dariKue} from './akun-store.mjs';
import * as O from './ongkir.mjs';
import {cariAlamat} from './lokasi.mjs';
const lihatPublik = o => ({...I.publik(o), lacak: O.bisaLacak(o)});
// Pemeriksaan admin membaca daftar Blob (kuota gratis 2.000/bulan), jadi hasil "boleh" diingat 20 menit per sesi.
const sah = new Map();
async function isAuthed(r) {
  const k = r.headers.get('cookie') || ''; if (!k) return false;
  if (sah.get(k) > Date.now()) return true;
  sah.delete(k); if (sah.size > 50) sah.clear();
  const ok = await (await import('./admin-store.mjs')).isAuthed(r);
  if (ok) sah.set(k, Date.now() + 20 * 60000);
  return ok;
}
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

// Nomor ditulis tanpa strip supaya tidak dibaca Kantor AI sebagai pesanan yang sama.
const kabar = (o, judul, isi) => kantor({text: `${judul}: ${o.no.replace(/-/g, ' ')}\nNama: ${o.nama}\n${o.produk}, ${o.ukuran}\n${isi}`, label: judul, page: '/pesan-banner'});

export const pesananApi = {
  async fetch(request) {
    const url = new URL(request.url), q = url.searchParams;
    if (!['GET', 'POST'].includes(request.method)) return new Response(null, {status: 405, headers: {Allow: 'GET, POST'}});
    if (request.method === 'POST' && request.headers.get('origin') !== url.origin) return json({error: 'Permintaan tidak diizinkan.'}, 403);
    if (!S.siap()) return json({error: 'Penyimpanan Vercel Blob belum terhubung.'}, 503);
    try {
      if (request.method === 'GET') {
        if (q.has('admin')) return (await isAuthed(request)) ? json({...(await S.lihat()), hariIni: I.hariIni()}) : json({error: 'Silakan masuk sebagai admin.'}, 401);
        if (q.has('foto')) {
          const m = /^([a-z0-9]{20})\/([a-z0-9]{24}\.(webp|jpg|png))$/.exec(q.get('foto')), isi = m && await S.bukaGambar(m[1], m[2]);
          if (!isi) return new Response(null, {status: 404});
          return new Response(isi, {headers: {'Content-Type': m[3] === 'jpg' ? 'image/jpeg' : 'image/' + m[3], 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex'}});
        }
        if (q.has('id')) return json({pesanan: lihatPublik(I.cariId(await S.lihat(), q.get('id')))});
        if (q.has('lacak')) {
          if (kebanyakan(request, 'lacak', 20)) return json({error: 'Terlalu sering dicek. Coba lagi 10 menit lagi.'}, 429);
          return json(await O.lacak(I.cariId(await S.lihat(), q.get('lacak'))));
        }
        const d = await S.lihat();
        return json({...I.ketersediaan(d), tarif: O.kurirTarif(d.atur)}, 200, q.has('segar') ? 'no-store' : 'public, max-age=0, s-maxage=20, stale-while-revalidate=40');
      }
      const raw = await request.text();
      if (raw.length > 4.2 * 1024 * 1024) return json({error: 'Gambarnya terlalu besar.'}, 413);
      let b; try { b = JSON.parse(raw || '{}'); } catch { return json({error: 'Data tidak valid.'}, 400); }
      if (!b || typeof b !== 'object') return json({error: 'Data tidak valid.'}, 400);
      if (raw.length > 6000 && !['foto', 'desain'].includes(b.action)) return json({error: 'Data terlalu panjang.'}, 413);
      const link = o => `${url.origin}/pesan-banner?p=${o.id}`;

      if (b.action === 'pesan') {
        if (b.situs) return json({error: 'Permintaan tidak diizinkan.'}, 400); // kolom jebakan bot
        if (kebanyakan(request, 'pesan', 6)) return json({error: 'Terlalu banyak pesanan dari perangkat ini. Hubungi admin lewat WhatsApp ya.'}, 429);
        const tarif = O.periksa(b); // dicek terhadap data asli dari formulir, sebelum kode pos dilengkapi
        if (!b.pos && b.alamat && b.kirim !== 'Ambil sendiri') { const t = await cariAlamat(b.alamat); if (t && t.posPasti) b.pos = t.pos; }
        const coba = I.pesan(I.rapikan(JSON.parse(JSON.stringify(await S.lihat()))), b, '', Date.now(), tarif); // periksa dulu sebelum meminta nomor order
        const no = await nomor(I.teksWa({...coba, no: ''}));
        const akun = await dariKue(request).catch(() => null);
        const {hasil: o} = await S.ubahData(d => { const x = I.pesan(d, b, no, Date.now(), tarif); if (akun) x.akun = akun.id; return x; });
        await kantor({text: I.teksWa(o, link(o)), label: 'Jadwal pesanan banner', page: '/pesan-banner'});
        return json({pesanan: lihatPublik(o), teks: I.teksWa(o, link(o))});
      }
      if (b.action === 'ongkir') {
        if (kebanyakan(request, 'ongkir', 60)) return json({error: 'Terlalu sering cek ongkir. Lanjut pesan saja, ongkirnya dikabari admin.'}, 429);
        return json(await O.tarif((await S.lihat()).atur, b));
      }
      if (b.action === 'cek') {
        if (kebanyakan(request, 'cek', 15)) return json({error: 'Terlalu banyak percobaan. Coba lagi 10 menit lagi.'}, 429);
        return json({pesanan: lihatPublik(I.cari(await S.lihat(), b.no, b.wa))});
      }
      if (b.action === 'pindah') {
        if (kebanyakan(request, 'pindah', 10)) return json({error: 'Terlalu sering ganti tanggal. Hubungi admin lewat WhatsApp ya.'}, 429);
        let lama; const {hasil: o} = await S.ubahData(d => { lama = I.cariId(d, b.id).tgl; return I.pindah(d, b.id, b.tgl); });
        if (lama !== o.tgl) await kabar(o, 'Pelanggan ganti tanggal', `Dari ${I.tglPanjang(lama)} ke ${I.tglPanjang(o.tgl)}.`);
        return json({pesanan: lihatPublik(o)});
      }

      if (b.action === 'batal') {
        if (kebanyakan(request, 'pindah', 10)) return json({error: 'Terlalu banyak permintaan. Hubungi admin lewat WhatsApp ya.'}, 429);
        const {hasil: o} = await S.ubahData(d => I.batal(d, b.id));
        await kabar(o, 'Pelanggan membatalkan', `Jadwal ${I.tglPanjang(o.tgl)} kosong lagi.`);
        return json({pesanan: lihatPublik(o)});
      }
      if (b.action === 'foto') {
        if (kebanyakan(request, 'foto', 20)) return json({error: 'Terlalu banyak foto. Sisanya kirim lewat WhatsApp admin.'}, 429);
        I.bolehFoto(await S.lihat(), b.id);
        const nama = await S.simpanGambar(b.id, b.data);
        try { return json({pesanan: lihatPublik((await S.ubahData(d => I.tambahFoto(d, b.id, nama))).hasil)}); }
        catch (e) { await S.hapusGambar(b.id, [nama]); throw e; }
      }
      if (b.action === 'jawab') {
        if (kebanyakan(request, 'jawab', 15)) return json({error: 'Terlalu banyak permintaan. Hubungi admin lewat WhatsApp ya.'}, 429);
        const {hasil: o} = await S.ubahData(d => I.jawabDesain(d, b.id, b.setuju === true, b.catatan));
        await kabar(o, b.setuju === true ? 'Desain disetujui' : 'Pelanggan minta revisi', b.setuju === true ? `Siap cetak untuk ${I.tglPanjang(o.tgl)}.` : 'Revisi: ' + o.desain.catatan);
        return json({pesanan: lihatPublik(o)});
      }

      if (!(await isAuthed(request))) return json({error: 'Sesi berakhir. Silakan masuk lagi.'}, 401);
      if (b.action === 'desain') {
        I.cariId(await S.lihat(), b.id);
        const nama = await S.simpanGambar(b.id, b.data); let lama = '';
        try {
          const {hasil, data} = await S.ubahData(d => { lama = I.cariId(d, b.id).desain?.file || ''; return I.pasangDesain(d, b.id, nama); });
          if (lama) await S.hapusGambar(b.id, [lama]);
          return json({ok: true, hasil, ...data, hariIni: I.hariIni()});
        } catch (e) { await S.hapusGambar(b.id, [nama]); throw e; }
      }
      const kerja = {
        simpan: d => I.simpan(d, b, I.nomorCadangan()), kirim: d => I.kirimPaket(d, b), ubah: d => I.ubah(d, b), hapus: d => I.hapus(d, b.id),
        atur: d => I.atur(d, b.atur && typeof b.atur === 'object' ? b.atur : {}), hari: d => I.hari(d, b.tgl, b.tutup === true)
      };
      if (!Object.hasOwn(kerja, b.action)) return json({error: 'Aksi tidak dikenal.'}, 400);
      const {hasil, data} = await S.ubahData(kerja[b.action]);
      if (b.action === 'hapus') await S.hapusGambar(hasil.id, [...(hasil.foto || []), hasil.desain?.file].filter(Boolean));
      return json({ok: true, hasil, ...data, hariIni: I.hariIni()});
    } catch (e) {
      if (e && e.status) return json({error: e.message}, e.status);
      console.error('pesanan', e && e.name, e && e.message);
      return json({error: 'Jadwal belum bisa dibuka. Coba lagi sebentar.'}, 500);
    }
  }
};
