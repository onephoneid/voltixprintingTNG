// API undangan digital self-service: pelanggan membuat & mengedit undangan, admin menandai lunas.
import {PAKET, storageReady, cleanData, cleanNikah, cleanKhitan, cleanUcapan, cleanAlbum, listUcapan, addUcapan, getPublic, create, update, checkKey, listAll, setStatus, validId, terimaBukti, buktiCocok, letakBukti} from '../server/undangan-store.mjs';
import {isAuthed, saveImage} from '../server/admin-store.mjs';
import {gambarBukti} from '../server/bukti.mjs';
import nabung from '../server/nabung-api.mjs';

// harus sama dengan id di public/undangan-digital/tema-ultah.json
const THEMES = ['dinosaurus', 'luar-angkasa', 'putri-kastil', 'unicorn-pelangi', 'bawah-laut', 'safari', 'konstruksi', 'superhero', 'balap-mobil', 'kereta-api', 'pesta-gamer', 'pesta-permen', 'pemadam-kebakaran', 'bajak-laut', 'sirkus-ceria', 'robot-pintar', 'sepak-bola', 'balerina', 'taman-peri', 'petualang-blok', 'arcade-piksel', 'penyihir-ungu', 'peternakan-ceria', 'ksatria-naga', 'koki-cilik', 'detektif-cilik', 'kemah-petualang', 'bintang-pop', 'kucing-kawaii'];
// harus sama dengan id di public/undangan-digital/tema-nikah.json
// harus sama dengan public/undangan-digital/tema-ucapan.json
const UCAPAN = {'natal-salju': 'natal', 'natal-merah-emas': 'natal', 'natal-ceria': 'natal', 'ramadhan-lentera': 'ramadhan', 'lebaran-ketupat': 'ramadhan', 'ramadhan-pastel': 'ramadhan', 'imlek-lampion': 'imlek', 'imlek-bunga-mei': 'imlek', 'imlek-koi': 'imlek'};
const THEMES_KHITAN = ['hijau-islami', 'biru-langit', 'navy-gold', 'lentera-malam', 'mint-pastel', 'superhero-cilik', 'astronot-cilik', 'safari-ceria'];
const THEMES_NIKAH = ['pagelaran-wayang', 'buku-popup', 'layar-lebar', 'rustic-boho', 'sage-garden', 'blush-rose', 'navy-gold', 'emerald-luxe', 'jawa-klasik', 'tropis-pantai', 'islami-elegan', 'putih-minimalis', 'lavender-dream', 'adat-palembang', 'adat-jawa-solo', 'adat-jawa-jogja', 'adat-sunda', 'adat-betawi', 'adat-minang', 'adat-batak', 'adat-bali', 'adat-bugis-makassar', 'adat-melayu', 'adat-aceh', 'adat-banjar', 'adat-dayak', 'adat-lampung', 'adat-sasak', 'adat-papua'];
const json = (data, status = 200) => Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});
const ipOf = r => (r.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
const hits = new Map();
function limited(ip, kind, max, ms) {
  const k = kind + '|' + ip, h = hits.get(k) || {n: 0, t: Date.now()};
  if (Date.now() - h.t > ms) { h.n = 0; h.t = Date.now(); }
  h.n++; hits.set(k, h);
  return h.n > max;
}

async function savePhoto(photo) {
  const m = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(String(photo || ''));
  if (!m) throw new Error('Format foto tidak dikenali.');
  if (m[2].length > 1.4 * 1024 * 1024) throw new Error('Foto terlalu besar.');
  const r = await saveImage('ud-foto', m[1], m[2]);
  return r.url;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.searchParams.has('nabung')) return nabung.fetch(request);
    if (!storageReady()) return json({error: 'Penyimpanan belum siap. Hubungi admin Voltix.'}, 503);

    if (request.method === 'GET') {
      if (url.searchParams.get('list') === '1') {
        if (!(await isAuthed(request))) return json({error: 'Silakan masuk sebagai admin.'}, 401);
        return json({items: await listAll(), paket: PAKET});
      }
      if (url.searchParams.get('bukti')) {
        if (!(await isAuthed(request))) return json({error: 'Silakan masuk sebagai admin.'}, 401);
        return gambarBukti(await letakBukti(url.searchParams.get('bukti')));
      }
      if (url.searchParams.get('ucapan')) return json({items: await listUcapan(url.searchParams.get('ucapan'))});
      const id = url.searchParams.get('id');
      const key = url.searchParams.get('key');
      if (key) { const r = await checkKey(id, key, true); return r ? json(r) : json({error: 'Link edit tidak valid.'}, 404); }
      const r = await getPublic(id);
      return r ? json(r) : json({error: 'Undangan tidak ditemukan.'}, 404);
    }
    if (request.method !== 'POST') return new Response(null, {status: 405, headers: {Allow: 'GET, POST'}});
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return json({error: 'Permintaan tidak diizinkan.'}, 403);
    const raw = await request.text();
    if (raw.length > 4.2 * 1024 * 1024) return json({error: 'Data terlalu besar. Coba foto lain.'}, 413);
    let b; try { b = JSON.parse(raw || '{}'); } catch { return json({error: 'Data tidak valid.'}, 400); }
    const ip = ipOf(request);

    try {
      if (b.action === 'status') {
        if (!(await isAuthed(request))) return json({error: 'Silakan masuk sebagai admin.'}, 401);
        const r = await setStatus(b.id, b.status, b.slug);
        return json({ok: true, id: r.id, status: r.status, slug: r.slug || ''});
      }
      if (b.action === 'bukti-cocok') {
        if (!(await isAuthed(request))) return json({error: 'Silakan masuk sebagai admin.'}, 401);
        await buktiCocok(b.id); return json({ok: true});
      }
      if (b.action === 'bukti') {
        if (limited(ip, 'bukti', 12, 60 * 60 * 1000)) return json({error: 'Terlalu sering mencoba. Coba lagi satu jam lagi.'}, 429);
        const r = await terimaBukti(b.id, b.key, b.foto, b.asli);
        return json({ok: true, status: r.status, slug: r.slug});
      }
      if (b.action === 'ucapan') {
        if (limited(ip, 'ucapan', 12, 60 * 60 * 1000)) return json({error: 'Terlalu sering. Coba lagi nanti.'}, 429);
        return json({ok: true, item: await addUcapan(b.id, b)});
      }
      if (b.action !== 'create' && b.action !== 'update') return json({error: 'Aksi tidak dikenal.'}, 400);
      if (limited(ip, b.action, b.action === 'create' ? 8 : 60, 60 * 60 * 1000)) return json({error: 'Terlalu sering. Coba lagi nanti.'}, 429);
      if (b.action === 'update' && !validId(b.id)) return json({error: 'Undangan tidak ditemukan.'}, 404);
      if (b.action === 'update' && !(await checkKey(b.id, b.key))) return json({error: 'Link edit tidak valid.'}, 403);

      const d = b.data && typeof b.data === 'object' ? {...b.data} : {};
      if (b.photo) d.foto = await savePhoto(b.photo);
      if (b.photoPria) d.fotoPria = await savePhoto(b.photoPria);
      if (b.photoWanita) d.fotoWanita = await savePhoto(b.photoWanita);
      const nikah = d.jenis === 'nikah', khitan = d.jenis === 'khitan', ucapan = d.jenis === 'ucapan', album = d.jenis === 'album';
      const data = album ? cleanAlbum(d) : ucapan ? cleanUcapan(d, Object.keys(UCAPAN), t => UCAPAN[t]) : nikah ? cleanNikah(d, THEMES_NIKAH) : khitan ? cleanKhitan(d, THEMES_KHITAN) : cleanData(d, THEMES);
      if (album) {
        if (data.nama.length < 3) return json({error: 'Isi nama acara dulu.'}, 400);
        if (!data.tanggal) return json({error: 'Isi tanggal acara dulu.'}, 400);
      } else if (ucapan) {
        if (!data.dari) return json({error: 'Isi nama pengirim dulu.'}, 400);
        if (data.amplopAktif && data.amplopMode === 'dana' && !data.danaKaget) return json({error: 'Tempel link DANA Kaget (https://link.dana.id/...) dulu.'}, 400);
        if (data.amplopAktif && data.amplopMode !== 'dana' && !data.waPengirim) return json({error: 'Isi nomor WhatsApp pengirim untuk klaim amplop.'}, 400);
      } else if (khitan) {
        if (!d.nama || String(d.nama).trim().length < 2) return json({error: 'Isi nama anak dulu.'}, 400);
        if (!data.tanggal) return json({error: 'Isi tanggal acara dulu.'}, 400);
      } else if (nikah) {
        if (!d.pria || !d.wanita) return json({error: 'Isi nama kedua mempelai dulu.'}, 400);
        if (!data.tanggal) return json({error: 'Isi tanggal akad atau resepsi dulu.'}, 400);
      } else {
        if (data.nama.length < 2) return json({error: 'Isi nama anak dulu.'}, 400);
        if (!data.tanggal) return json({error: 'Isi tanggal acara dulu.'}, 400);
      }
      if (!data.waPemesan) return json({error: 'Nomor WhatsApp pemesan belum benar (contoh 0812xxxxxxx).'}, 400);

      if (b.action === 'create') { const r = await create(data, album ? {...(b.kamera || {}), aktif: true, paksa: ''} : null); return json({ok: true, id: r.id, key: r.key, invite: r.rec}); }
      return json({ok: true, id: b.id, invite: await update(b.id, b.key, data)});
    } catch (e) {
      return json({error: e instanceof Error ? e.message : 'Gagal menyimpan. Coba lagi.'}, 400);
    }
  }
};
