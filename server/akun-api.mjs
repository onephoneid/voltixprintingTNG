// Akun pelanggan, dilayani lewat /api/recent-orders?akun=1 (paket Vercel gratis dibatasi 12 fungsi).
//  GET                -> {akun|null, google: client id publik}; &daftar=1 menambah daftar pesanan akun itu
//  POST {action:'daftar'|'masuk'|'google'|'keluar'|'profil'|'sandi'|'tambah'|'hapus'}   (pelanggan)
//  POST {action:'cari'|'sementara'}                                                    (admin)
import * as A from './akun-store.mjs';
import * as S from './pesanan-store.mjs';
import * as I from './pesanan-inti.mjs';
const json = (data, status = 200, kue) => Response.json(data, {status, headers: {'Cache-Control': 'no-store', ...(kue ? {'Set-Cookie': kue} : {})}});
const isAuthed = async r => (await import('./admin-store.mjs')).isAuthed(r);

const hits = new Map(); // per 15 menit, per instance
function kebanyakan(k, maks) {
  const kini = Date.now(); if (hits.size > 5000) hits.clear();
  const h = hits.get(k); if (!h || kini - h.t > 900000) { hits.set(k, {n: 1, t: kini}); return false; }
  return ++h.n > maks;
}
const ipOf = r => (r.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
const milik = (d, id) => d.orders.filter(o => o.akun === id).sort((a, b) => b.buat - a.buat).slice(0, 100).map(I.publik);

export const akunApi = {
  async fetch(request) {
    const url = new URL(request.url), q = url.searchParams;
    if (!['GET', 'POST'].includes(request.method)) return new Response(null, {status: 405, headers: {Allow: 'GET, POST'}});
    if (request.method === 'POST' && request.headers.get('origin') !== url.origin) return json({error: 'Permintaan tidak diizinkan.'}, 403);
    if (!S.siap()) return json({error: 'Penyimpanan belum terhubung.'}, 503);
    try {
      if (request.method === 'GET') {
        const a = await A.dariKue(request), r = {akun: a && A.publik(a), google: A.googleId()};
        if (a && q.has('daftar')) r.pesanan = milik(await S.lihat(), a.id);
        return json(r);
      }
      const raw = await request.text(); if (raw.length > 8000) return json({error: 'Data terlalu panjang.'}, 413);
      let b; try { b = JSON.parse(raw || '{}'); } catch { return json({error: 'Data tidak valid.'}, 400); }
      if (!b || typeof b !== 'object') return json({error: 'Data tidak valid.'}, 400);
      const ip = ipOf(request), sering = () => json({error: 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.'}, 429);
      const selesai = ({id, a}) => json({akun: A.publik(a)}, 200, A.kue(id, a.v));

      if (b.action === 'keluar') return json({akun: null}, 200, A.hapusKue());
      if (b.action === 'daftar') { if (kebanyakan('d|' + ip, 6)) return sering(); return selesai(await A.daftar(b)); }
      if (b.action === 'masuk') {
        if (kebanyakan('m|' + ip, 20) || kebanyakan('e|' + String(b.email || '').trim().toLowerCase().slice(0, 120), 8)) return sering();
        return selesai(await A.masuk(b));
      }
      if (b.action === 'google') { if (kebanyakan('g|' + ip, 30)) return sering(); return selesai(await A.masukGoogle(b.credential)); }
      if (b.action === 'cari' || b.action === 'sementara') {
        if (!(await isAuthed(request))) return json({error: 'Silakan masuk sebagai admin.'}, 401);
        return json(b.action === 'cari' ? {akun: await A.cariAdmin(b.email)} : {sandi: await A.sandiSementara(b.email)});
      }

      const saya = await A.dariKue(request);
      if (!saya) return json({error: 'Sesi berakhir. Silakan masuk lagi.'}, 401, A.hapusKue());
      if (b.action === 'profil') return json({akun: A.publik(await A.profil(saya.id, b))});
      if (b.action === 'sandi') { if (kebanyakan('s|' + saya.id, 8)) return sering(); return selesai({id: saya.id, a: await A.gantiSandi(saya.id, b.lama, b.baru)}); }
      if (b.action === 'tambah') { // pesanan lama dimasukkan ke akun: butuh nomor order + WA yang dipakai saat pesan
        if (kebanyakan('t|' + saya.id, 15)) return sering();
        const {data} = await S.ubahData(d => { const o = I.cari(d, b.no, b.wa); if (o.akun && o.akun !== saya.id) throw new I.Salah('Pesanan ini sudah ada di akun lain.', 409); o.akun = saya.id; return o; });
        return json({pesanan: milik(data, saya.id)});
      }
      if (b.action === 'hapus') {
        await S.ubahData(d => { d.orders.forEach(o => { if (o.akun === saya.id) delete o.akun; }); });
        await A.hapus(saya.id);
        return json({akun: null}, 200, A.hapusKue());
      }
      return json({error: 'Aksi tidak dikenal.'}, 400);
    } catch (e) {
      if (e && e.status) return json({error: e.message}, e.status);
      console.error('akun', e && e.name, e && e.message);
      return json({error: 'Akun belum bisa dibuka. Coba lagi sebentar.'}, 500);
    }
  }
};
