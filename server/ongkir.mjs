// Tarif & lacak kurir. Semua lewat API resmi pihak ketiga, aktif setelah key diisi di Vercel:
//  AGENWEBSITE_API_KEY (awk_live_...)  ongkir JNE, SPX, GoSend, Lalamove. Paket gratis 150 permintaan/hari.
//  KLIKRESI_API_KEY                    lacak resi JNE dan SPX, bayar per permintaan yang berhasil.
//  BITESHIP_API_KEY (biteship_...)     cadangan: ongkir JNE, GoSend, Lalamove dan lacak JNE.
// Tanpa key, ongkir JNE, GoSend, dan Lalamove dihitung dari tabel tarif di Atur jadwal; SPX dan resi diisi admin. GoSend & Lalamove dilacak dengan link dari aplikasinya.
import {createHash, createHmac, timingSafeEqual} from 'node:crypto';
import {resolvePin, routeDistanceKm} from './shipping-location.mjs';
import {cariAlamat} from './lokasi.mjs';
import {Salah, adaTabel, hitungTarif} from './pesanan-inti.mjs';
const TOKO = {lat: -6.242338, lon: 106.7282454};
const KODE = {JNE: 'jne', SPX: 'spx', GoSend: 'gosend', Lalamove: 'lalamove'}, KODE_BITESHIP = {JNE: 'jne', GoSend: 'gojek', Lalamove: 'lalamove'};
const INSTAN = ['GoSend', 'Lalamove'];
const env = n => String(process.env[n] || '').trim();
const adaAgen = () => env('AGENWEBSITE_API_KEY').startsWith('awk_'), adaBiteship = () => env('BITESHIP_API_KEY').startsWith('biteship_'), adaKlik = () => env('KLIKRESI_API_KEY').length > 7;
// Kurir yang tarifnya bisa dicek pelanggan saat ini. Kode pos toko diisi admin di Atur jadwal.
export const kurirTarif = atur => Object.keys(KODE).filter(k => adaTabel(atur.harga, k) || (adaAgen() && atur.posAsal) || (adaBiteship() && KODE_BITESHIP[k] && (INSTAN.includes(k) || atur.posAsal)));

async function minta(nama, url, headers, body) { // -> JSON, atau null kalau kurir menolak
  let r;
  try { r = await fetch(url, {method: body ? 'POST' : 'GET', headers: {Accept: 'application/json', ...headers, ...(body ? {'Content-Type': 'application/json'} : {})}, ...(body ? {body: JSON.stringify(body)} : {}), signal: AbortSignal.timeout(12000)}); }
  catch (e) { console.error(nama, e && e.name); return null; }
  const d = await r.json().catch(() => null);
  if (!r.ok || !d || d.success === false) { console.error(nama, r.status, JSON.stringify((d && (d.error || d.message)) || '').slice(0, 200)); return null; }
  return d;
}
const biteship = (path, body) => minta('biteship', 'https://api.biteship.com/v1' + path, {Authorization: 'Bearer ' + env('BITESHIP_API_KEY')}, body);

// Berat perkiraan dari luas banner. Angkanya bisa diubah admin di Atur jadwal.
export function berat(atur, produk, ukuran, jumlah) {
  const m = /(\d{2,4})\D+(\d{2,4})/.exec(String(ukuran || ''));
  if (!m) return 0;
  const n = Math.min(1000, Math.max(1, Math.round(+jumlah) || 1));
  return Math.ceil(atur.beratKemas + n * (m[1] * m[2] / 10000 * atur.beratM2 + (produk === 'Banner Wisuda' && +m[1] === 60 && +m[2] === 160 ? atur.beratStand : 0)));
}

// Tarif ditandatangani supaya angka dari browser tidak bisa diubah. Hanya berlaku untuk tujuan & ukuran yang sama.
const rahasia = () => createHash('sha256').update('voltix-ongkir:' + (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID || '')).digest();
const isi = (b, layanan, harga, exp) => JSON.stringify([b.kirim, b.produk, b.ukuran, Math.round(+b.jumlah) || 1, String(b.pos || '').trim(), String(b.maps || '').trim(), String(b.alamat || '').trim(), layanan, harga, exp]);
const tanda = s => createHmac('sha256', rahasia()).update(s).digest('base64url');
export function periksa(b) { // -> {layanan, harga} atau null
  const t = b && b.tarif; if (!t || typeof t !== 'object' || !(t.exp > Date.now()) || !Number.isInteger(t.harga)) return null;
  const x = Buffer.from(String(t.tanda || '')), y = Buffer.from(tanda(isi(b, String(t.layanan), t.harga, t.exp)));
  return x.length === y.length && timingSafeEqual(x, y) ? {layanan: String(t.layanan).slice(0, 60), harga: t.harga} : null;
}

const simpanan = new Map(); // hasil 20 menit per instance, supaya kuota API tidak boros
const ambil = k => { const h = simpanan.get(k); return h && h.t > Date.now() ? h.v : null; };
const taruh = (k, v, menit) => { if (simpanan.size > 500) simpanan.clear(); simpanan.set(k, {v, t: Date.now() + menit * 60000}); return v; };

const rapi = (kurir, l) => l.filter(x => Number(x.harga) > 0).map(x => ({layanan: String(x.layanan || '').replace(new RegExp('^' + kurir + '\\s+', 'i'), '').slice(0, 60), lama: String(x.lama || '').slice(0, 40), harga: Math.round(Number(x.harga))})).sort((x, y) => x.harga - y.harga).slice(0, 8);
async function dariAgen(kurir, atur, pos, titik, gram) {
  const d = await minta('agenwebsite', 'https://api.agenwebsite.com/v1/rates', {'x-api-key': env('AGENWEBSITE_API_KEY')}, {
    shipper: {zipcode: atur.posAsal, ...(titik ? {latlng: `${TOKO.lat},${TOKO.lon}`} : {})}, destination: {zipcode: pos, ...(titik ? {latlng: `${titik.latitude},${titik.longitude}`} : {})},
    weight: gram, couriers: [KODE[kurir]], sort: 'cheapest'});
  return rapi(kurir, ((d && d.data && d.data.rates) || []).filter(x => x.courier_code === KODE[kurir]).map(x => ({layanan: x.service_name, lama: x.etd_text, harga: x.cost})));
}
async function dariBiteship(kurir, atur, pos, titik, gram) {
  const d = await biteship('/rates/couriers', {couriers: KODE_BITESHIP[kurir], items: [{name: 'Banner', value: 50000, weight: gram, quantity: 1}],
    ...(titik ? {origin_latitude: TOKO.lat, origin_longitude: TOKO.lon, destination_latitude: titik.latitude, destination_longitude: titik.longitude} : {origin_postal_code: +atur.posAsal, destination_postal_code: +pos})});
  return rapi(kurir, ((d && d.pricing) || []).map(x => ({layanan: x.courier_service_name || x.type, lama: x.duration, harga: x.price})));
}

async function jarak(titik) { // km lewat jalan; kalau layanan rute sibuk, garis lurus x 1,35
  const k = 'j|' + titik.latitude + ',' + titik.longitude, ada = ambil(k); if (ada) return ada;
  try { return taruh(k, await routeDistanceKm(titik.latitude, titik.longitude), 1440); } catch (e) { console.error('rute', e && e.message); }
  const r = Math.PI / 180, x = Math.sin((titik.latitude - TOKO.lat) * r / 2) ** 2 + Math.cos(TOKO.lat * r) * Math.cos(titik.latitude * r) * Math.sin((titik.longitude - TOKO.lon) * r / 2) ** 2;
  return Math.max(.1, Math.round(6371 * 2 * Math.asin(Math.sqrt(x)) * 1.35 * 10) / 10);
}
const dariTabel = async (kurir, atur, pos, titik, gram) => hitungTarif(atur.harga, kurir, {pos, km: titik ? await jarak(titik) : 0, gram});

export async function tarif(atur, b) {
  const kurir = String(b.kirim), instan = INSTAN.includes(kurir);
  if (!kurirTarif(atur).includes(kurir)) throw new Salah('Ongkir kurir ini dikabari admin lewat WhatsApp.', 409);
  const gram = berat(atur, b.produk, b.ukuran, b.jumlah), tuju = await cariAlamat(b.alamat), pos = String(b.pos || '').trim() || (tuju ? tuju.pos : ''), agen = adaAgen() && atur.posAsal;
  if (!gram) throw new Salah('Pilih ukuran bannernya dulu supaya beratnya bisa dihitung.');
  let titik = null;
  if (instan) {
    if (!b.maps) { if (tuju && tuju.tingkat !== 'kota') titik = tuju; }
    else try { titik = await resolvePin(String(b.maps).trim()); } catch (e) { throw new Salah(e && e.name === 'Error' ? e.message : 'Link Maps belum bisa dibaca. Coba lagi.'); }
  }
  if (instan && !titik) throw new Salah('Tambahkan kelurahan atau kecamatan tujuan supaya ongkirnya muncul.');
  if ((agen || !instan) && !/^[1-9]\d{4}$/.test(pos)) throw new Salah('Tambahkan kecamatan dan kota tujuan supaya ongkirnya muncul.');
  const k = ['t', kurir, agen ? 'agen' : adaBiteship() ? 'biteship' : JSON.stringify(atur.harga), atur.posAsal, pos, titik ? titik.latitude.toFixed(4) + ',' + titik.longitude.toFixed(4) : '', gram].join('|');
  let l = ambil(k);
  if (!l) {
    l = agen ? await dariAgen(kurir, atur, pos, titik, gram) : [];
    if (!l.length && adaBiteship() && KODE_BITESHIP[kurir]) l = await dariBiteship(kurir, atur, pos, titik, gram);
    if (!l.length && adaTabel(atur.harga, kurir)) l = await dariTabel(kurir, atur, pos, titik, gram);
    if (!l.length) throw new Salah(`${kurir} belum memberi tarif ke tujuan ini. Kamu tetap bisa pesan, ongkirnya dikabari admin.`, 409);
    taruh(k, l, 30);
  }
  const exp = Date.now() + 2 * 3600000;
  return {gram, tujuan: tuju ? tuju.label : '', pos: tuju && tuju.posPasti ? tuju.pos : '', pilihan: l.map(x => ({...x, exp, tanda: tanda(isi(b, x.layanan, x.harga, exp))}))};
}

const NOMOR = /^[A-Za-z0-9-]{6,40}$/;
export const bisaLacak = o => NOMOR.test(o.resi || '') && ((adaKlik() && ['JNE', 'SPX'].includes(o.kirim)) || (adaBiteship() && o.kirim === 'JNE'));
export async function lacak(o) {
  if (!bisaLacak(o)) throw new Salah('Lacak otomatis belum tersedia untuk kiriman ini.', 409);
  const k = 'l|' + o.kirim + '|' + o.resi, ada = ambil(k); if (ada) return ada;
  let l = [];
  if (adaKlik()) {
    const d = await minta('klikresi', `https://klikresi.com/api/trackings/${encodeURIComponent(o.resi)}/couriers/${KODE[o.kirim]}`, {'x-api-key': env('KLIKRESI_API_KEY')});
    l = ((d && d.data && d.data.histories) || []).map(h => ({ket: h.message || h.status, waktu: h.date}));
  }
  if (!l.length && adaBiteship() && o.kirim === 'JNE') {
    const d = await biteship(`/trackings/${encodeURIComponent(o.resi)}/couriers/jne`);
    l = ((d && d.history) || []).map(h => ({ket: h.note || h.status, waktu: h.updated_at}));
  }
  l = l.map(h => ({ket: String(h.ket || '').slice(0, 200), waktu: String(h.waktu || '').slice(0, 30)})).filter(h => h.ket).sort((x, y) => (Date.parse(y.waktu) || 0) - (Date.parse(x.waktu) || 0)).slice(0, 30);
  return taruh(k, {riwayat: l}, l.length ? 20 : 5);
}
