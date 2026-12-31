// Aturan jadwal pesanan banner (murni, tanpa penyimpanan): dipakai server dan tes.
// Data: {atur:{buka,kuota,minHari,maksHari,libur:[0-6],tutup:['YYYY-MM-DD']}, orders:[...]}
export const ATUR = {buka: true, kuota: 5, minHari: 2, maksHari: 90, libur: [], tutup: []};
export const STATUS = ['baru', 'desain', 'cetak', 'siap', 'selesai', 'batal'];
export const PRODUK = ['Banner Ulang Tahun', 'Banner Wisuda', 'Banner Usaha', 'Banner Acara'];
export const SUMBER = ['Website', 'WhatsApp', 'Shopee', 'Langsung'];
export const KIRIM = ['Ambil sendiri', 'JNE', 'GoSend', 'Lainnya'];
export const MAKS_FOTO = 4;
const okFile = n => /^[a-z0-9]{24}\.(webp|jpg|png)$/.test(String(n || ''));
// Gambar template yang dipilih dari galeri: hanya gambar milik website sendiri.
export const okContoh = u => !String(u).includes('..') && (/^\/assets\/[\w.\-/]+\.(webp|png|jpe?g)$/i.test(u) || /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/uploads\/[\w.\-]+$/i.test(u) || /^\/api\/media\?p=uploads%2F[\w.\-]+$/i.test(u));
export class Salah extends Error { constructor(pesan, status = 400) { super(pesan); this.status = status; } }

const HARI = 86400000;
const satu = (v, n) => String(v == null ? '' : v).replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const banyak = (v, n) => String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[<>\u0000-\u0009\u000b-\u001f]/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const bulat = (v, a, b, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
export const tglOk = t => /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t)) && new Date(t).toISOString().slice(0, 10) === t;
export const hariIni = (kini = Date.now()) => new Date(kini + 7 * 3600000).toISOString().slice(0, 10); // WIB
export const tambah = (t, n) => new Date(Date.parse(t) + n * HARI).toISOString().slice(0, 10);
const dow = t => new Date(t).getUTCDay();
export function rapikanWa(v) {
  let n = String(v || '').replace(/\D/g, '');
  if (n.startsWith('0')) n = '62' + n.slice(1); else if (n.startsWith('8')) n = '62' + n;
  return /^628\d{7,11}$/.test(n) ? n : '';
}
const acak = n => { const h = 'abcdefghjkmnpqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map(x => h[x % h.length]).join(''); };

export function rapikan(d) {
  d = d && typeof d === 'object' ? d : {};
  return {atur: aturBersih({...ATUR, ...(d.atur || {})}), orders: Array.isArray(d.orders) ? d.orders : []};
}
function aturBersih(a) {
  const list = v => Array.isArray(v) ? v : [];
  return {
    buka: a.buka !== false, kuota: bulat(a.kuota, 1, 200, ATUR.kuota), minHari: bulat(a.minHari, 0, 30, ATUR.minHari), maksHari: bulat(a.maksHari, 7, 365, ATUR.maksHari),
    libur: [...new Set(list(a.libur).map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 6))].sort(),
    tutup: [...new Set(list(a.tutup).filter(tglOk))].sort().slice(-400)
  };
}
export const terisi = (d, tgl, kecuali) => d.orders.filter(o => o.tgl === tgl && o.status !== 'batal' && o.id !== kecuali).length;

// Tanggal yang bisa dipilih pelanggan. Tidak berisi data pesanan siapa pun.
export function ketersediaan(d, kini = Date.now()) {
  const ini = hariIni(kini), a = d.atur, min = tambah(ini, a.minHari), maks = tambah(ini, a.maksHari), isi = {};
  for (const o of d.orders) if (o.status !== 'batal' && o.tgl >= min && o.tgl <= maks) isi[o.tgl] = (isi[o.tgl] || 0) + 1;
  return {buka: a.buka, hariIni: ini, min, maks, libur: a.libur, tutup: a.tutup.filter(t => t >= min && t <= maks), penuh: Object.keys(isi).filter(t => isi[t] >= a.kuota).sort()};
}
export function cekTanggal(d, tgl, kini, kecuali) {
  if (!tglOk(tgl)) throw new Salah('Pilih tanggalnya dulu.');
  const a = d.atur, ini = hariIni(kini);
  if (!a.buka) throw new Salah('Pesanan online sedang ditutup. Hubungi admin lewat WhatsApp.', 409);
  if (tgl < tambah(ini, a.minHari) || tgl > tambah(ini, a.maksHari)) throw new Salah('Tanggal itu di luar jadwal yang dibuka. Pilih tanggal lain.', 409);
  if (a.libur.includes(dow(tgl)) || a.tutup.includes(tgl)) throw new Salah('Tanggal itu libur. Pilih tanggal lain.', 409);
  if (terisi(d, tgl, kecuali) >= a.kuota) throw new Salah('Tanggal itu baru saja penuh. Pilih tanggal lain.', 409);
}

function isi(b, publik) {
  const wa = rapikanWa(b.wa), nama = satu(b.nama, 60), ukuran = satu(b.ukuran, 40);
  if (nama.length < 2) throw new Salah('Isi nama pemesan.');
  if (publik && !wa) throw new Salah('Nomor WhatsApp belum benar, contoh 0812xxxxxxx.');
  if (!publik && b.wa && !wa) throw new Salah('Nomor WhatsApp belum benar. Kosongkan kalau tidak ada.');
  if (!PRODUK.includes(b.produk)) throw new Salah('Pilih jenis bannernya.');
  if (!ukuran) throw new Salah('Pilih ukuran bannernya.');
  return {nama, wa, produk: b.produk, ukuran, jumlah: bulat(b.jumlah, 1, 1000, 1), teks: banyak(b.teks, 300), catatan: banyak(b.catatan, 600), kirim: KIRIM.includes(b.kirim) ? b.kirim : 'Ambil sendiri'};
}
export function nomorCadangan(kini = Date.now()) { return 'VXB-' + hariIni(kini).slice(5).replace('-', '') + '-' + acak(4).toUpperCase(); }

// ---------- pelanggan ----------
export function pesan(d, b, no, kini = Date.now()) {
  const f = isi(b, true);
  if (!f.teks) throw new Salah('Isi tulisan yang mau dicetak di banner.');
  cekTanggal(d, b.tgl, kini);
  if (d.orders.filter(o => o.wa === f.wa && o.status === 'baru').length >= 5) throw new Salah('Nomor ini masih punya 5 pesanan yang menunggu dikonfirmasi. Hubungi admin dulu ya.', 429);
  const o = {id: acak(20), no, tgl: b.tgl, jam: '', status: 'baru', ...f, contoh: okContoh(b.contoh) ? String(b.contoh).slice(0, 300) : '', foto: [], sumber: 'Website', buat: kini, ubah: kini};
  d.orders.push(o);
  return o;
}
export const publik = o => ({id: o.id, no: o.no, tgl: o.tgl, jam: o.jam, status: o.status, produk: o.produk, ukuran: o.ukuran, jumlah: o.jumlah, kirim: o.kirim, nama: o.nama.split(' ')[0],
  contoh: o.contoh || '', foto: o.foto || [], desain: o.desain ? {file: o.desain.file, ke: o.desain.ke, hasil: o.desain.hasil, catatan: o.desain.catatan} : null});
export const cariId = (d, id) => { const o = /^[a-z0-9]{20}$/.test(String(id)) && d.orders.find(x => x.id === id); if (!o) throw new Salah('Pesanan tidak ditemukan.', 404); return o; };
export function cari(d, no, wa) {
  no = String(no || '').trim().toUpperCase(); wa = rapikanWa(wa);
  const o = no && wa && d.orders.find(x => x.no.toUpperCase() === no && x.wa === wa);
  if (!o) throw new Salah('Belum ketemu. Cek lagi nomor order dan nomor WhatsApp yang dipakai saat pesan.', 404);
  return o;
}
export function pindah(d, id, tgl, kini = Date.now()) {
  const o = cariId(d, id);
  if (o.status !== 'baru') throw new Salah('Pesanan sudah dikerjakan. Untuk ganti tanggal, hubungi admin lewat WhatsApp.', 409);
  if (o.tgl !== tgl) { cekTanggal(d, tgl, kini, id); o.tgl = tgl; o.ubah = kini; }
  return o;
}

export function batal(d, id, kini = Date.now()) {
  const o = cariId(d, id);
  if (o.status !== 'baru') throw new Salah('Pesanan sudah dikerjakan. Untuk membatalkan, hubungi admin lewat WhatsApp.', 409);
  o.status = 'batal'; o.ubah = kini;
  return o;
}
export function bolehFoto(d, id) { // foto/referensi dari pelanggan
  const o = cariId(d, id);
  if (!['baru', 'desain'].includes(o.status)) throw new Salah('Pesanan sudah masuk cetak. Kirim foto lewat WhatsApp admin ya.', 409);
  if ((o.foto || []).length >= MAKS_FOTO) throw new Salah(`Maksimal ${MAKS_FOTO} foto. Sisanya kirim lewat WhatsApp admin.`, 409);
  return o;
}
export function tambahFoto(d, id, file, kini = Date.now()) {
  const o = bolehFoto(d, id);
  if (!okFile(file)) throw new Salah('Foto tidak valid.');
  o.foto = [...(o.foto || []), file]; o.ubah = kini;
  return o;
}
export function jawabDesain(d, id, setuju, catatan, kini = Date.now()) {
  const o = cariId(d, id);
  if (!o.desain || o.status !== 'desain') throw new Salah('Belum ada desain yang perlu dijawab.', 409);
  if (o.desain.hasil !== 'menunggu') throw new Salah('Desain ini sudah dijawab. Untuk perubahan lain, hubungi admin.', 409);
  catatan = setuju ? '' : banyak(catatan, 400);
  if (!setuju && !catatan) throw new Salah('Tulis bagian mana yang mau diubah.');
  Object.assign(o.desain, {hasil: setuju ? 'setuju' : 'revisi', catatan}); o.ubah = kini;
  return o;
}

// ---------- admin (boleh melewati kuota & hari libur) ----------
export function simpan(d, b, no, kini = Date.now()) {
  const f = isi(b, false);
  if (!tglOk(b.tgl)) throw new Salah('Isi tanggalnya.');
  const extra = {tgl: b.tgl, jam: /^([01]\d|2[0-3]):[0-5]\d$/.test(b.jam || '') ? b.jam : '', status: STATUS.includes(b.status) ? b.status : 'baru', sumber: SUMBER.includes(b.sumber) ? b.sumber : 'WhatsApp', ubah: kini};
  if (b.id) return Object.assign(cariId(d, b.id), f, extra);
  const o = {id: acak(20), no: satu(b.no, 30).toUpperCase() || no, ...f, ...extra, buat: kini};
  d.orders.push(o);
  return o;
}
export function ubah(d, b, kini = Date.now()) { // status dan/atau tanggal saja
  const o = cariId(d, b.id);
  if (b.status !== undefined) { if (!STATUS.includes(b.status)) throw new Salah('Status tidak dikenal.'); o.status = b.status; }
  if (b.tgl !== undefined) { if (!tglOk(b.tgl)) throw new Salah('Tanggal tidak valid.'); o.tgl = b.tgl; }
  o.ubah = kini;
  return o;
}
export function pasangDesain(d, id, file, kini = Date.now()) {
  const o = cariId(d, id);
  if (!okFile(file)) throw new Salah('Gambar desain tidak valid.');
  if (!['baru', 'desain'].includes(o.status)) throw new Salah('Ubah status ke Desain dulu sebelum mengirim desain baru.', 409);
  o.status = 'desain'; o.desain = {file, ke: (o.desain ? o.desain.ke : 0) + 1, hasil: 'menunggu', catatan: ''}; o.ubah = kini;
  return o;
}
export function hapus(d, id) { const o = cariId(d, id); d.orders.splice(d.orders.indexOf(o), 1); return o; }
export function atur(d, b) { return (d.atur = aturBersih({...d.atur, ...b, tutup: d.atur.tutup})); }
export function hari(d, tgl, tutup) {
  if (!tglOk(tgl)) throw new Salah('Tanggal tidak valid.');
  const s = new Set(d.atur.tutup); tutup ? s.add(tgl) : s.delete(tgl);
  return (d.atur = aturBersih({...d.atur, tutup: [...s]}));
}

const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HR = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const tglPanjang = t => `${HR[dow(t)]}, ${+t.slice(8)} ${BLN[+t.slice(5, 7) - 1]} ${t.slice(0, 4)}`;
// Teks WhatsApp: judul & baris "No. Order/Produk/Ukuran" dibaca Kantor AI Voltix dan program affiliate.
export const teksWa = (o, link = '', no = o.no) => ['KEBUTUHAN CETAK — VOLTIX PRINTING', ...(no ? ['No. Order: ' + no] : []), '', 'Nama: ' + o.nama, 'WhatsApp: ' + o.wa, 'Produk: ' + o.produk, 'Ukuran: ' + o.ukuran, 'Jumlah: ' + o.jumlah,
  'Jadwal jadi: ' + tglPanjang(o.tgl), 'Penerimaan: ' + o.kirim, '', 'Tulisan di banner:', o.teks, ...(o.catatan ? ['', 'Tema & catatan:', o.catatan] : []), ...(link ? ['', 'Foto & status pesanan: ' + link] : []), '', 'Mohon konfirmasi harga dan jadwalnya. '].join('\n');
