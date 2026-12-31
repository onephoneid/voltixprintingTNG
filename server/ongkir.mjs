// Tarif & lacak kurir lewat Biteship (aggregator resmi JNE, GoSend, Lalamove). Aktif setelah BITESHIP_API_KEY diisi di Vercel.
// Tanpa key, ongkir dan resi tetap diisi admin. SPX tidak tersedia di Biteship, jadi selalu manual.
import {createHash, createHmac, timingSafeEqual} from 'node:crypto';
import {resolvePin} from './shipping-location.mjs';
import {Salah} from './pesanan-inti.mjs';
const DASAR = 'https://api.biteship.com/v1', TOKO = {lat: -6.242338, lon: 106.7282454};
const KODE = {JNE: 'jne', GoSend: 'gojek', Lalamove: 'lalamove'};
const key = () => String(process.env.BITESHIP_API_KEY || '').trim();
export const aktif = () => key().startsWith('biteship_');
export const kurirTarif = () => aktif() ? Object.keys(KODE) : [];

async function biteship(path, body) {
  let r;
  try { r = await fetch(DASAR + path, {method: body ? 'POST' : 'GET', headers: {Authorization: 'Bearer ' + key(), 'Content-Type': 'application/json'}, ...(body ? {body: JSON.stringify(body)} : {}), signal: AbortSignal.timeout(9000)}); }
  catch { throw new Salah('Kurir sedang tidak bisa dihubungi. Coba lagi sebentar.', 502); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.success === false) { console.error('biteship', path.split('/')[1], r.status, d.code, String(d.error || '').slice(0, 200)); return null; }
  return d;
}

// Berat perkiraan dari luas banner. Angkanya bisa diubah admin di Atur jadwal.
export function berat(atur, produk, ukuran, jumlah) {
  const m = /(\d{2,4})\D+(\d{2,4})/.exec(String(ukuran || ''));
  if (!m) return 0;
  const n = Math.min(1000, Math.max(1, Math.round(+jumlah) || 1));
  return Math.ceil(atur.beratKemas + n * (m[1] * m[2] / 10000 * atur.beratM2 + (produk === 'Banner Wisuda' && +m[1] === 60 && +m[2] === 160 ? atur.beratStand : 0)));
}

// Tarif ditandatangani supaya angka dari browser tidak bisa diubah. Hanya berlaku untuk tujuan & ukuran yang sama.
const rahasia = () => createHash('sha256').update('voltix-ongkir:' + (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID || '')).digest();
const isi = (b, layanan, harga, exp) => JSON.stringify([b.kirim, b.produk, b.ukuran, Math.round(+b.jumlah) || 1, String(b.pos || '').trim(), String(b.maps || '').trim(), layanan, harga, exp]);
const tanda = s => createHmac('sha256', rahasia()).update(s).digest('base64url');
export function periksa(b) { // -> {layanan, harga} atau null
  const t = b && b.tarif; if (!t || typeof t !== 'object' || !(t.exp > Date.now()) || !Number.isInteger(t.harga)) return null;
  const x = Buffer.from(String(t.tanda || '')), y = Buffer.from(tanda(isi(b, String(t.layanan), t.harga, t.exp)));
  return x.length === y.length && timingSafeEqual(x, y) ? {layanan: String(t.layanan).slice(0, 60), harga: t.harga} : null;
}

const simpanan = new Map(); // hasil 20 menit per instance, supaya kuota API tidak boros
const ambil = k => { const h = simpanan.get(k); return h && h.t > Date.now() ? h.v : null; };
const taruh = (k, v, menit) => { if (simpanan.size > 500) simpanan.clear(); simpanan.set(k, {v, t: Date.now() + menit * 60000}); return v; };

export async function tarif(atur, b) {
  const kode = KODE[b.kirim];
  if (!aktif() || !kode) throw new Salah('Ongkir kurir ini dikabari admin lewat WhatsApp.', 409);
  const gram = berat(atur, b.produk, b.ukuran, b.jumlah);
  if (!gram) throw new Salah('Pilih ukuran bannernya dulu supaya beratnya bisa dihitung.');
  const kirim = {couriers: kode, origin_latitude: TOKO.lat, origin_longitude: TOKO.lon, items: [{name: b.produk || 'Banner', value: 50000, weight: gram, quantity: 1}]};
  let kunci;
  if (kode === 'jne') {
    const pos = String(b.pos || '').trim();
    if (!/^[1-9]\d{4}$/.test(pos)) throw new Salah('Isi kode pos tujuan, 5 angka.');
    if (!atur.posAsal) throw new Salah('Ongkir JNE dikabari admin lewat WhatsApp.', 409);
    delete kirim.origin_latitude; delete kirim.origin_longitude;
    kirim.origin_postal_code = +atur.posAsal; kirim.destination_postal_code = +pos; kunci = pos;
  } else {
    if (!b.maps) throw new Salah('Tempel link Google Maps lokasi tujuan.');
    let p; try { p = await resolvePin(String(b.maps).trim()); } catch (e) { throw new Salah(e && e.name === 'Error' ? e.message : 'Link Maps belum bisa dibaca. Coba lagi.'); }
    kirim.destination_latitude = p.latitude; kirim.destination_longitude = p.longitude; kunci = p.latitude.toFixed(4) + ',' + p.longitude.toFixed(4);
  }
  const k = ['t', kode, atur.posAsal, kunci, gram].join('|');
  let l = ambil(k);
  if (!l) {
    const d = await biteship('/rates/couriers', kirim);
    l = ((d && d.pricing) || []).filter(x => Number(x.price) > 0).map(x => ({layanan: String(x.courier_service_name || x.type || '').slice(0, 60), lama: String(x.duration || '').slice(0, 40), harga: Math.round(Number(x.price))})).sort((x, y) => x.harga - y.harga).slice(0, 8);
    if (!l.length) throw new Salah(`${b.kirim} belum memberi tarif ke tujuan ini. Kamu tetap bisa pesan, ongkirnya dikabari admin.`, 409);
    taruh(k, l, 20);
  }
  const exp = Date.now() + 2 * 3600000;
  return {gram, pilihan: l.map(x => ({...x, exp, tanda: tanda(isi(b, x.layanan, x.harga, exp))}))};
}

const NOMOR = /^[A-Za-z0-9-]{6,40}$/;
export const bisaLacak = o => aktif() && o.kirim === 'JNE' && NOMOR.test(o.resi || '');
export async function lacak(o) {
  if (!bisaLacak(o)) throw new Salah('Lacak otomatis belum tersedia untuk kiriman ini.', 409);
  const k = 'l|' + o.kirim + '|' + o.resi, ada = ambil(k); if (ada) return ada;
  const d = await biteship(`/trackings/${encodeURIComponent(o.resi)}/couriers/${KODE[o.kirim]}`);
  if (!d) return taruh(k, {riwayat: []}, 5);
  return taruh(k, {riwayat: (d.history || []).map(h => ({ket: String(h.note || h.status || '').slice(0, 200), waktu: String(h.updated_at || '').slice(0, 30)})).filter(h => h.ket).sort((x, y) => (Date.parse(y.waktu) || 0) - (Date.parse(x.waktu) || 0)).slice(0, 30)}, 15);
}
